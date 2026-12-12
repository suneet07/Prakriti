// server/src/routes/orders.js
// -----------------------------------------------------------------------------
// Orders.
//   POST /api/orders                  place an order (guest or signed in)
//   POST /api/orders/:number/pay      (re)start a Razorpay payment
//   POST /api/orders/:number/verify   confirm a Razorpay payment (signature check)
//   GET  /api/orders/:number?k=KEY    one order, using the secret link key
//   POST /api/orders/track            find an order by number + email or phone
//   GET  /api/orders                  the signed-in customer's orders
//
// The browser only sends WHAT it wants (slug, qty, personalisation). Names and
// prices come from the catalogue here, totals from the shared pricing rules.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import crypto from 'node:crypto';
import { Order } from '../models/Order.js';
import { optionalAuth, requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { productBySlug, totalsFor, MAX_QTY_PER_ITEM, PERSONALIZATION_LIMITS, deductStock } from '../catalog.js';
import { getSettings, pricingRules } from '../models/Setting.js';
import { checkCoupon, redeemCoupon } from '../lib/coupons.js';
import { notify } from '../models/content.js';
import { orderEmails } from '../lib/mailer.js';
import { checker, str, cleanPhone, EMAIL_RE, PHONE_RE, PINCODE_RE } from '../lib/validate.js';
import { code, secret } from '../lib/ids.js';
import { config } from '../config.js';
import { razorpayEnabled, createRazorpayOrder, verifySignature } from '../lib/razorpay.js';

const router = Router();

/* Build the Razorpay part of a response (amount, ids) for the browser popup. */
async function startRazorpay(order) {
  const rp = await createRazorpayOrder({ amountRupees: order.total, receipt: order.orderNumber });
  order.payment.razorpayOrderId = rp.id;
  await order.save();
  return {
    keyId: config.razorpayKeyId, // public key id, safe to share
    orderId: rp.id,
    amount: rp.amount,
    currency: rp.currency,
    name: 'Prakritik',
    description: `Order ${order.orderNumber}`,
    prefill: { name: order.contact.name, email: order.contact.email, contact: order.contact.phone },
  };
}

/* New-order bell notification + emails (never blocks the response). */
export function announce(order, settings) {
  notify({ type: 'order', title: `New order ${order.orderNumber}`, body: `${order.contact.name} · ₹${order.total.toLocaleString('en-IN')} · ${order.payment.method === 'cod' ? 'COD' : 'Paid online'}`, link: `/admin/orders/${order._id}`, permission: 'orders.view' });
  orderEmails(order, settings?.general?.siteUrl || '').catch(() => {});
}

/* ---------- Place an order ---------- */
router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 15 }), optionalAuth, async (req, res, next) => {
  try {
    const b = req.body ?? {};
    const v = checker();

    // Contact + address
    const contact = { name: str(b.contact?.name, 80), email: str(b.contact?.email, 120).toLowerCase(), phone: cleanPhone(b.contact?.phone).replace(/^\+91/, '') }; // stored as 10 digits
    const address = {
      line1: str(b.address?.line1, 150),
      line2: str(b.address?.line2, 150),
      city: str(b.address?.city, 60),
      state: str(b.address?.state, 60),
      pincode: str(b.address?.pincode, 6),
    };
    v.need('name', contact.name.length >= 2, 'Please enter your full name.');
    v.need('email', EMAIL_RE.test(contact.email), 'Please enter a valid email address.');
    v.need('phone', PHONE_RE.test(contact.phone), 'Please enter a valid 10-digit mobile number.');
    v.need('line1', address.line1.length >= 5, 'Please enter your house / street address.');
    v.need('city', address.city.length >= 2, 'Please enter your city.');
    v.need('state', address.state.length >= 2, 'Please choose your state.');
    v.need('pincode', PINCODE_RE.test(address.pincode), 'Please enter a valid 6-digit PIN code.');

    // Payment method
    const method = b.paymentMethod === 'razorpay' ? 'razorpay' : b.paymentMethod === 'cod' ? 'cod' : '';
    v.need('paymentMethod', !!method, 'Please choose how you would like to pay.');
    // Admin panel > Payment methods can switch either method off.
    const settings = await getSettings();
    const rules = pricingRules(settings);
    v.need('paymentMethod', method !== 'razorpay' || (razorpayEnabled() && settings.payments.razorpayEnabled), 'Online payment is not available right now. Please choose Cash on Delivery.');
    v.need('paymentMethod', method !== 'cod' || settings.payments.codEnabled, 'Cash on Delivery is not available right now. Please pay online.');
    // Delivery method: express only when switched on in Admin > Shipping methods.
    const shippingMethod = b.shippingMethod === 'express' && rules.expressEnabled ? 'express' : 'standard';

    // Items: re-priced from the catalogue
    const items = [];
    const raw = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
    for (const it of raw) {
      const p = await productBySlug(it?.slug); // from MongoDB (admin-managed)
      const qty = Math.floor(Number(it?.qty));
      if (!p) { v.need('items', false, 'One of the products in your cart is no longer available.'); break; }
      if (p.productType === 'quotation') { v.need('items', false, `${p.name} is sold on quotation only. Please request a quote from its page.`); break; }
      if (p.stock <= 0) { v.need('items', false, `${p.name} is out of stock.`); break; }
      if (!(qty >= 1 && qty <= Math.min(MAX_QTY_PER_ITEM, p.stock))) { v.need('items', false, `Please choose a quantity of 1 to ${Math.min(MAX_QTY_PER_ITEM, p.stock)} for ${p.name}.`); break; }
      let personalization;
      if (p.personalization.length && it.personalization) {
        const names = p.personalization.includes('names') ? str(it.personalization.names, PERSONALIZATION_LIMITS.names) : '';
        const message = p.personalization.includes('message') ? str(it.personalization.message, PERSONALIZATION_LIMITS.message) : '';
        if (names || message) personalization = { names, message };
      }
      items.push({ slug: p.slug, name: p.name, img: p.img, price: p.price, qty, gstRate: p.gstRate, personalization });
    }
    v.need('items', items.length > 0, 'Your cart is empty.');
    if (!v.ok) return v.fail(res);

    // Coupon: checked again here (the browser's discount is never trusted).
    let coupon = null;
    let discount = 0;
    if (b.coupon) {
      const subtotal = items.reduce((sum, l) => sum + l.price * l.qty, 0);
      const c = await checkCoupon(b.coupon, subtotal, contact.email);
      if (c.error) { v.need('coupon', false, c.error); return v.fail(res); }
      coupon = c.coupon;
      discount = c.discount;
    }

    const totals = totalsFor(items, rules, { discount, method: shippingMethod, cod: method === 'cod' });
    if (method === 'cod' && rules.codMax > 0 && totals.total > rules.codMax) {
      v.need('paymentMethod', false, `Cash on Delivery is available on orders up to ₹${rules.codMax.toLocaleString('en-IN')}. Please pay online.`);
      return v.fail(res);
    }
    if (coupon && !(await redeemCoupon(coupon))) { v.need('coupon', false, 'This coupon has just been fully used.'); return v.fail(res); }
    const order = new Order({
      orderNumber: code('PRK'),
      accessKey: secret(),
      user: req.user?._id,
      contact,
      address,
      note: str(b.note, 300),
      items,
      ...totals,
      shippingMethod,
      coupon: coupon ? { code: coupon.code, type: coupon.type, value: coupon.value } : undefined,
      payment: { method, status: 'pending' },
      status: method === 'cod' ? 'placed' : 'awaiting_payment',
      history: [{ status: method === 'cod' ? 'placed' : 'awaiting_payment', note: method === 'cod' ? 'Order placed (Cash on Delivery)' : 'Waiting for online payment' }],
    });
    // COD orders are real right away: take the items off stock now.
    // (Razorpay orders do this once the payment is verified.)
    if (method === 'cod') await deductStock(order);

    // Order numbers are random; on the (very rare) clash, draw another.
    for (let i = 0; ; i++) {
      try { await order.save(); break; } catch (err) {
        if (err.code === 11000 && i < 4) { order.orderNumber = code('PRK'); continue; }
        throw err;
      }
    }

    // Bell + emails for COD orders now; online orders once they are paid.
    if (method === 'cod') announce(order, settings);

    const out = { order: order.toPublic(), key: order.accessKey };
    if (method === 'razorpay') {
      try {
        out.razorpay = await startRazorpay(order);
      } catch (err) {
        console.log('[orders] Razorpay order failed:', err.message);
        out.paymentError = 'Online payment could not be started. You can retry from the order page.';
      }
    }
    return res.status(201).json(out);
  } catch (err) {
    return next(err);
  }
});

/* Load an order by number + key (the secret from the confirmation link). */
async function byKey(req) {
  const order = await Order.findOne({ orderNumber: str(req.params.number, 20).toUpperCase() });
  const key = str(req.query.k ?? req.body?.k, 64);
  if (!order || !key) return null;
  const a = Buffer.from(order.accessKey);
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? order : null;
}

/* ---------- Retry an online payment ---------- */
router.post('/:number/pay', rateLimit({ windowMs: 10 * 60_000, max: 20 }), async (req, res, next) => {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.payment.method !== 'razorpay' || order.payment.status === 'paid') return res.status(400).json({ error: 'This order does not need a payment.' });
    if (!razorpayEnabled()) return res.status(503).json({ error: 'Online payment is not available right now.' });
    return res.json({ razorpay: await startRazorpay(order) });
  } catch (err) {
    return next(err);
  }
});

/* ---------- Confirm a Razorpay payment ---------- */
router.post('/:number/verify', rateLimit({ windowMs: 10 * 60_000, max: 30 }), async (req, res, next) => {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body ?? {};
    if (orderId !== order.payment.razorpayOrderId || !verifySignature({ orderId, paymentId, signature })) {
      order.history.push({ status: order.status, note: 'Payment verification failed' });
      await order.save();
      return res.status(400).json({ error: 'We could not verify this payment. If money was taken, it will be refunded automatically.' });
    }
    if (order.payment.status !== 'paid') {
      order.payment.status = 'paid';
      order.payment.razorpayPaymentId = str(paymentId, 60);
      order.payment.paidAt = new Date();
      if (order.status === 'awaiting_payment') order.status = 'placed';
      await deductStock(order);
      order.history.push({ status: 'placed', note: 'Payment received online' });
      await order.save();
      announce(order, await getSettings());
    }
    return res.json({ order: order.toPublic() });
  } catch (err) {
    return next(err);
  }
});

/* ---------- Track by number + email or phone ---------- */
router.post('/track', rateLimit({ windowMs: 10 * 60_000, max: 20 }), async (req, res, next) => {
  try {
    const number = str(req.body?.orderNumber, 20).toUpperCase();
    const who = str(req.body?.contact, 120).toLowerCase();
    const order = number && who ? await Order.findOne({ orderNumber: number }) : null;
    const match = order && (order.contact.email === who || order.contact.phone === cleanPhone(who).replace(/^\+91/, ''));
    // Same answer whether the number or the contact was wrong (no guessing).
    if (!match) return res.status(404).json({ error: 'We couldn’t find an order with those details. Please check the order number and the email or phone used at checkout.' });
    return res.json({ order: order.toPublic(), key: order.accessKey });
  } catch (err) {
    return next(err);
  }
});

/* ---------- My orders ---------- */
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const orders = await Order.find({ $or: [{ user: req.user._id }, { 'contact.email': req.user.email }] })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ orders: orders.map((o) => ({ ...o.toPublic(), key: o.accessKey })) });
  } catch (err) {
    return next(err);
  }
});

/* ---------- One order via secret link ---------- */
router.get('/:number', async (req, res, next) => {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    return res.json({ order: order.toPublic() });
  } catch (err) {
    return next(err);
  }
});

export default router;
