// server/src/routes/webhooks.js
// -----------------------------------------------------------------------------
// Webhooks: Razorpay and Shiprocket call these URLs on their own (server to
// server) when something happens, even if the customer closed the browser.
//
//   POST /api/webhooks/razorpay    payment.captured / payment.failed / refund.processed
//        Signed: header X-Razorpay-Signature = HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET)
//   POST /api/webhooks/shiprocket  courier status updates (AWB scans)
//        Checked: header x-api-key must equal SHIPROCKET_WEBHOOK_TOKEN
//
// These routes need the RAW body (for the signature), so index.js mounts them
// BEFORE express.json().
// -----------------------------------------------------------------------------
import express, { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { Order } from '../models/Order.js';
import { verifyWebhook } from '../lib/razorpay.js';
import { deductStock } from '../catalog.js';
import { announce } from './orders.js';
import { getSettings } from '../models/Setting.js';

const router = Router();
const raw = express.raw({ type: 'application/json', limit: '200kb' });

/* ---------- Razorpay ---------- */
router.post('/razorpay', raw, async (req, res) => {
  const body = req.body instanceof Buffer ? req.body : Buffer.from('');
  if (!verifyWebhook(body, req.get('X-Razorpay-Signature'))) return res.status(400).json({ error: 'Bad signature' });

  let event;
  try { event = JSON.parse(body.toString('utf8')); } catch { return res.status(400).json({ error: 'Bad JSON' }); }

  try {
    const pay = event.payload?.payment?.entity;
    const refund = event.payload?.refund?.entity;

    if (event.event === 'payment.captured' && pay?.order_id) {
      const order = await Order.findOne({ 'payment.razorpayOrderId': pay.order_id });
      if (order && order.payment.status !== 'paid') {
        order.payment.status = 'paid';
        order.payment.razorpayPaymentId = pay.id;
        order.payment.paidAt = new Date();
        if (order.status === 'awaiting_payment') order.status = 'placed';
        order.history.push({ status: order.status, note: 'Payment captured (Razorpay webhook)' });
        await deductStock(order);
        await order.save();
        announce(order, await getSettings());
      }
    }

    if (event.event === 'payment.failed' && pay?.order_id) {
      const order = await Order.findOne({ 'payment.razorpayOrderId': pay.order_id });
      if (order && order.payment.status === 'pending') {
        order.payment.status = 'failed';
        order.history.push({ status: order.status, note: `Payment failed: ${pay.error_description || 'declined'}` });
        await order.save();
      }
    }

    if (event.event?.startsWith('refund.') && refund?.payment_id) {
      // Keep our refund line in step with Razorpay (pending -> processed / failed).
      const order = await Order.findOne({ 'payment.razorpayPaymentId': refund.payment_id });
      const line = order?.payment.refunds.find((r) => r.refundId === refund.id);
      if (line) { line.status = refund.status; await order.save(); }
    }
  } catch (err) {
    console.error('[webhook] razorpay', err);
    return res.status(500).json({ error: 'Failed' }); // Razorpay retries later
  }
  return res.json({ ok: true });
});

/* ---------- Shiprocket ---------- */

// Shiprocket status text -> our order status (only the ones that matter).
const SR_TO_STATUS = { 'PICKED UP': 'shipped', 'IN TRANSIT': 'shipped', 'OUT FOR DELIVERY': 'shipped', DELIVERED: 'delivered', 'RTO DELIVERED': 'returned' };

router.post('/shiprocket', express.json({ limit: '200kb' }), async (req, res) => {
  const token = String(req.get('x-api-key') || '');
  const expected = config.shiprocketWebhookToken;
  const ok = expected && token.length === expected.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  if (!ok) return res.status(401).json({ error: 'Bad token' });

  try {
    const b = req.body ?? {};
    const awb = String(b.awb || '');
    const order = awb ? await Order.findOne({ 'shipment.awb': awb }) : null;
    if (order) {
      const status = String(b.current_status || b.shipment_status || '').toUpperCase();
      order.shipment.lastStatus = status;
      order.shipment.events = (b.scans || []).slice(-50).map((s) => ({ at: new Date(s.date), status: s.activity || s['sr-status-label'], location: s.location }));
      const next = SR_TO_STATUS[status];
      if (next && next !== order.status && !['cancelled', 'returned'].includes(order.status)) {
        order.status = next;
        order.history.push({ status: next, note: `Courier update: ${status}` });
        // COD orders are paid when delivered (cash collected by the courier).
        if (next === 'delivered' && order.payment.method === 'cod' && order.payment.status === 'pending') {
          order.payment.status = 'paid';
          order.payment.paidAt = new Date();
        }
      }
      await order.save();
    }
  } catch (err) {
    console.error('[webhook] shiprocket', err);
  }
  return res.json({ ok: true }); // always 200 so Shiprocket doesn't disable the hook
});

export default router;
