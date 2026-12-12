// server/src/services/razorpay.js
// -----------------------------------------------------------------------------
// The two Razorpay calls we need, without an SDK:
//  1. createRazorpayOrder(): before the payment popup opens, tell Razorpay the
//     amount (in paise). The browser then opens Checkout with that order id.
//  2. verifySignature(): after payment, Razorpay gives the browser
//     (order_id, payment_id, signature). We recompute the signature with our
//     secret; only a match proves the payment really happened.
// Docs: https://razorpay.com/docs/payments/server-integration/
// -----------------------------------------------------------------------------
import crypto from 'node:crypto';
import { config } from '../config.js';

export const razorpayEnabled = () => Boolean(config.razorpayKeyId && config.razorpayKeySecret);

export async function createRazorpayOrder({ amountRupees, receipt }) {
  const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: Math.round(amountRupees * 100), currency: 'INR', receipt, notes: { receipt } }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Razorpay: ${data?.error?.description || res.status}`);
  return data; // { id: 'order_...', amount, currency, ... }
}

export function verifySignature({ orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', config.razorpayKeySecret).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// -----------------------------------------------------------------------------
// Admin-side Razorpay calls (used by the admin panel's Payments section).
// -----------------------------------------------------------------------------

/* Small helper for authenticated Razorpay REST calls. */
async function rzp(path, { method = 'GET', body } = {}) {
  const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Razorpay: ${data?.error?.description || res.status}`);
  return data;
}

/** Live details of one payment (method, status, bank, fee...). */
export const fetchPayment = (paymentId) => rzp(`/payments/${encodeURIComponent(paymentId)}`);

/**
 * Refund a captured payment. amountRupees omitted = full refund.
 * Docs: https://razorpay.com/docs/api/refunds/create-normal/
 */
export const refundPayment = (paymentId, amountRupees, notes = {}) =>
  rzp(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: { ...(amountRupees ? { amount: Math.round(amountRupees * 100) } : {}), speed: 'normal', notes },
  });

/** true when the test keys are in use (key id starts with rzp_test_). */
export const razorpayTestMode = () => config.razorpayKeyId.startsWith('rzp_test_');

/**
 * Webhook signature check. Razorpay signs the RAW request body with the
 * webhook secret (Dashboard > Webhooks). rawBody must be the exact bytes.
 */
export function verifyWebhook(rawBody, signature) {
  if (!config.razorpayWebhookSecret || !signature) return false;
  const expected = crypto.createHmac('sha256', config.razorpayWebhookSecret).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
