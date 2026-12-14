// server/src/controllers/orders.controller.js
// -----------------------------------------------------------------------------
// Storefront order handlers (/api/orders/*):
//   createOrder    POST /api/orders                  place an order (signed in)
//   retryPayment   POST /api/orders/:number/pay      (re)start Razorpay payment
//   verifyPayment  POST /api/orders/:number/verify   confirm Razorpay signature
//   trackOrder     POST /api/orders/track            find by number + contact
//   listMyOrders   GET  /api/orders                  signed-in customer's orders
//   getOrderByKey  GET  /api/orders/:number?k=KEY    one order via secret link
// -----------------------------------------------------------------------------
import crypto from 'node:crypto';
import { Order } from '../models/Order.js';
import { productBySlug, totalsFor, MAX_QTY_PER_ITEM, PERSONALIZATION_LIMITS, deductStock, restoreStock } from '../services/catalog.js';
import { getSettings, pricingRules } from '../models/Setting.js';
import { checkCoupon, redeemCoupon, releaseCoupon } from '../services/coupons.js';
import { notify } from '../models/content.js';
import { orderEmails } from '../services/mailer.js';
import { checker, str, cleanPhone, EMAIL_RE, PHONE_RE, PINCODE_RE } from '../lib/validate.js';
import { code, secret } from '../lib/ids.js';
import { config } from '../config.js';
import { razorpayEnabled, createRazorpayOrder, verifySignature } from '../services/razorpay.js';

/**
 * Razorpay Checkout details for an order.
 * AUDIT FIX: if the order already has a Razorpay order id, REUSE it instead of
 * creating a new one. Before, every "Retry payment" made a new Razorpay order
 * and overwrote the saved id. If the customer had actually paid the first one
 * (e.g. the popup closed late), that payment's webhook / verify call could no
 * longer find our order: money taken, order still "awaiting payment".
 * A Razorpay order accepts several payment attempts, so one per order is right.
 */
async function startRazorpay(order) {
  let rpOrderId = order.payment.razorpayOrderId;
  let amount = Math.round(order.total * 100); // paise, same rule as createRazorpayOrder
  let currency = 'INR';
  if (!rpOrderId) {
    const rp = await createRazorpayOrder({ amountRupees: order.total, receipt: order.orderNumber });
    rpOrderId = rp.id;
    amount = rp.amount;
    currency = rp.currency;
    order.payment.razorpayOrderId = rp.id;
    await order.save();
  }
  return {
    keyId: config.razorpayKeyId,
    orderId: rpOrderId,
    amount,
    currency,
    name: 'Prakritik',
    description: `Order ${order.orderNumber}`,
    prefill: { name: order.contact.name, email: order.contact.email, contact: order.contact.phone },
  };
}

/**
 * Mark a Razorpay order as PAID, exactly once. Used by BOTH the browser's
 * verify call and the Razorpay webhook (controllers/webhooks.controller.js).
 *
 * AUDIT FIX (double processing): the browser verify and the webhook usually
 * arrive at almost the same moment. Both used to read "pending", and both then
 * took stock off and sent the "new order" alert/emails, so stock went down
 * twice. Now the switch to "paid" is ONE atomic update that only matches while
 * the payment is not paid yet: only the first caller wins and does the
 * follow-up work; the second just gets the order back.
 *
 * AUDIT FIX (paid after cancel): if staff had already cancelled the unpaid
 * order, the payment is still recorded, but stock is NOT taken and the order
 * stays cancelled; a note + admin alert says a refund is needed.
 *
 * Returns the order (or null when no order has this Razorpay order id).
 */
export async function markOrderPaid(rpOrderId, paymentId, via) {
  const claimed = await Order.findOneAndUpdate(
    { 'payment.razorpayOrderId': rpOrderId, 'payment.status': { $in: ['pending', 'failed'] } },
    { $set: { 'payment.status': 'paid', 'payment.razorpayPaymentId': str(paymentId, 60), 'payment.paidAt': new Date() } },
    { returnDocument: 'after' }
  );
  if (!claimed) return Order.findOne({ 'payment.razorpayOrderId': rpOrderId }); // already handled (or unknown)

  if (claimed.status === 'cancelled') {
    claimed.history.push({ status: 'cancelled', note: `Payment received (${via}) AFTER the order was cancelled. Refund it from the Payments card.` });
    await claimed.save();
    notify({
      type: 'order',
      title: `Refund needed: ${claimed.orderNumber}`,
      body: `Paid ₹${claimed.total.toLocaleString('en-IN')} after the order was cancelled`,
      link: `/admin/orders/${claimed._id}`,
      permission: 'orders.view',
    });
    return claimed;
  }

  if (claimed.status === 'awaiting_payment') claimed.status = 'placed';
  const { short } = await deductStock(claimed); // money is in: never refuse here
  claimed.history.push({ status: claimed.status, note: `Payment received online (${via})` });
  if (short.length) {
    // Stock ran out while the customer was paying: tell staff right away.
    claimed.history.push({ status: claimed.status, note: `Not enough stock for: ${short.join(', ')}. Restock or refund.` });
    notify({ type: 'order', title: `Stock short on ${claimed.orderNumber}`, body: short.join(', '), link: `/admin/orders/${claimed._id}`, permission: 'orders.view' });
  }
  await claimed.save();
  announce(claimed, await getSettings());
  return claimed;
}

export function announce(order, settings) {
  notify({
    type: 'order',
    title: `New order ${order.orderNumber}`,
    body: `${order.contact.name} · ₹${order.total.toLocaleString('en-IN')} · ${order.payment.method === 'cod' ? 'COD' : 'Paid online'}`,
    link: `/admin/orders/${order._id}`,
    permission: 'orders.view',
  });
  orderEmails(order, settings?.general?.siteUrl || '').catch(() => {});
}

async function byKey(req) {
  const order = await Order.findOne({ orderNumber: str(req.params.number, 20).toUpperCase() });
  const key = str(req.query.k ?? req.body?.k, 64);
  if (!order || !key) return null;
  const a = Buffer.from(order.accessKey);
  const b = Buffer.from(key);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? order : null;
}

export async function createOrder(req, res, next) {
  try {
    const b = req.body ?? {};
    const v = checker();

    const contact = { name: str(b.contact?.name, 80), email: str(b.contact?.email, 120).toLowerCase(), phone: cleanPhone(b.contact?.phone).replace(/^\+91/, '') };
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

    const method = b.paymentMethod === 'razorpay' ? 'razorpay' : b.paymentMethod === 'cod' ? 'cod' : '';
    v.need('paymentMethod', !!method, 'Please choose how you would like to pay.');
    const settings = await getSettings();
    const rules = pricingRules(settings);
    v.need('paymentMethod', method !== 'razorpay' || (razorpayEnabled() && settings.payments.razorpayEnabled), 'Online payment is not available right now. Please choose Cash on Delivery.');
    v.need('paymentMethod', method !== 'cod' || settings.payments.codEnabled, 'Cash on Delivery is not available right now. Please pay online.');
    // AUDIT FIX: respect "Standard delivery" being switched off in Admin >
    // Settings > Shipping. Before, the order silently fell back to standard
    // (with the standard fee) even when the store only offered express.
    const standardOn = settings.shipping.standardEnabled !== false;
    const shippingMethod = rules.expressEnabled && (b.shippingMethod === 'express' || !standardOn) ? 'express' : 'standard';
    v.need('shippingMethod', standardOn || rules.expressEnabled, 'Delivery is not available right now. Please contact us.');

    const items = [];
    // AUDIT FIX: the same product can appear on several cart lines (e.g. two
    // mugs with different names printed). The stock check used to look at one
    // line at a time, so 2 lines of 3 passed against a stock of 4. Now the
    // quantity is added up per product and checked as a whole.
    const wanted = new Map(); // slug -> total qty across lines
    const raw = Array.isArray(b.items) ? b.items.slice(0, 30) : [];
    for (const it of raw) {
      const p = await productBySlug(it?.slug);
      const qty = Math.floor(Number(it?.qty));
      if (!p) { v.need('items', false, 'One of the products in your cart is no longer available.'); break; }
      if (p.productType === 'quotation') { v.need('items', false, `${p.name} is sold on quotation only. Please request a quote from its page.`); break; }
      if (p.stock <= 0) { v.need('items', false, `${p.name} is out of stock.`); break; }
      if (!(qty >= 1 && qty <= Math.min(MAX_QTY_PER_ITEM, p.stock))) { v.need('items', false, `Please choose a quantity of 1 to ${Math.min(MAX_QTY_PER_ITEM, p.stock)} for ${p.name}.`); break; }
      const totalQty = (wanted.get(p.slug) || 0) + qty;
      if (totalQty > p.stock) { v.need('items', false, `Only ${p.stock} of ${p.name} left. Please reduce the quantity in your cart.`); break; }
      wanted.set(p.slug, totalQty);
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

    // AUDIT FIX (order of steps): stock and the coupon use are taken BEFORE
    // the order is saved, so if anything after that fails they are given back.
    // Before, a failed save left the stock reduced and the coupon "used" for
    // an order that did not exist.
    if (method === 'cod') {
      // COD is final at this point: refuse if someone else just bought the last piece.
      const st = await deductStock(order, { strict: true });
      if (!st.ok) { v.need('items', false, `${st.short[0]} just went out of stock. Please update your cart.`); return v.fail(res); }
    }
    if (coupon && !(await redeemCoupon(coupon))) {
      if (method === 'cod') await restoreStock(order);
      v.need('coupon', false, 'This coupon has just been fully used.');
      return v.fail(res);
    }

    try {
      for (let i = 0; ; i++) {
        try { await order.save(); break; } catch (err) {
          if (err.code === 11000 && i < 4) { order.orderNumber = code('PRK'); continue; }
          throw err;
        }
      }
    } catch (err) {
      // Give back what we took for an order that was never stored.
      if (method === 'cod') await restoreStock(order).catch(() => {});
      if (coupon) await releaseCoupon(coupon).catch(() => {});
      throw err;
    }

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
}

export async function retryPayment(req, res, next) {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.payment.method !== 'razorpay' || order.payment.status !== 'pending' && order.payment.status !== 'failed') return res.status(400).json({ error: 'This order does not need a payment.' });
    // AUDIT FIX: a cancelled order must not take money.
    if (order.status === 'cancelled') return res.status(400).json({ error: 'This order was cancelled. Please place a new order.' });
    if (!razorpayEnabled()) return res.status(503).json({ error: 'Online payment is not available right now.' });
    return res.json({ razorpay: await startRazorpay(order) });
  } catch (err) {
    return next(err);
  }
}

export async function verifyPayment(req, res, next) {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body ?? {};
    if (orderId !== order.payment.razorpayOrderId || !verifySignature({ orderId, paymentId, signature })) {
      order.history.push({ status: order.status, note: 'Payment verification failed' });
      await order.save();
      return res.status(400).json({ error: 'We could not verify this payment. If money was taken, it will be refunded automatically.' });
    }
    // Shared, race-safe "mark paid" (the webhook may be doing the same right now).
    const paid = await markOrderPaid(orderId, paymentId, 'checkout');
    return res.json({ order: (paid || order).toPublic() });
  } catch (err) {
    return next(err);
  }
}

export async function trackOrder(req, res, next) {
  try {
    const number = str(req.body?.orderNumber, 20).toUpperCase();
    const who = str(req.body?.contact, 120).toLowerCase();
    const order = number && who ? await Order.findOne({ orderNumber: number }) : null;
    const match = order && (order.contact.email === who || order.contact.phone === cleanPhone(who).replace(/^\+91/, ''));
    if (!match) return res.status(404).json({ error: 'We couldn’t find an order with those details. Please check the order number and the email or phone used at checkout.' });
    return res.json({ order: order.toPublic(), key: order.accessKey });
  } catch (err) {
    return next(err);
  }
}

export async function listMyOrders(req, res, next) {
  try {
    // AUDIT FIX (privacy): orders are matched by the checkout email ONLY when
    // the account's email is verified (Google sign-in). Email + password sign
    // up does not verify the email, so anyone could register with someone
    // else's address and see their orders: name, phone, home address and the
    // secret order link. Own orders (user id) always match.
    const or = [{ user: req.user._id }];
    if (req.user.emailVerified) or.push({ 'contact.email': req.user.email });
    const orders = await Order.find({ $or: or })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ orders: orders.map((o) => ({ ...o.toPublic(), key: o.accessKey })) });
  } catch (err) {
    return next(err);
  }
}

export async function getOrderByKey(req, res, next) {
  try {
    const order = await byKey(req);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    return res.json({ order: order.toPublic() });
  } catch (err) {
    return next(err);
  }
}
