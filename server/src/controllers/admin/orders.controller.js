// server/src/controllers/admin/orders.controller.js
// -----------------------------------------------------------------------------
// Admin order fulfilment, Razorpay payment/refund & Shiprocket shipment handlers.
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import { Order } from '../../models/Order.js';
import { logActivity } from '../../models/Activity.js';
import { getSettings, defaultPackage } from '../../models/Setting.js';
import { paging, listResult, searchRegex, sendCsv, ORDER_STATUSES, NEXT_STATUS } from '../../lib/adminHelpers.js';
import { str, PINCODE_RE } from '../../lib/validate.js';
import { restoreStock, deductStock } from '../../services/catalog.js';
import { razorpayEnabled, fetchPayment, refundPayment } from '../../services/razorpay.js';
import * as shiprocket from '../../services/shiprocket.js';

function filterFrom(q) {
  const f = {};
  if (q.status && ORDER_STATUSES[q.status]) f.status = q.status;
  if (q.payment) f['payment.status'] = String(q.payment);
  if (q.method === 'cod' || q.method === 'razorpay') f['payment.method'] = q.method;
  if (q.from || q.to) {
    f.createdAt = {};
    if (q.from) f.createdAt.$gte = new Date(`${q.from}T00:00:00`);
    if (q.to) f.createdAt.$lte = new Date(`${q.to}T23:59:59.999`);
  }
  const rx = searchRegex(q.q);
  if (rx) f.$or = [{ orderNumber: rx }, { 'contact.name': rx }, { 'contact.email': rx }, { 'contact.phone': rx }, { 'shipment.awb': rx }];
  return f;
}

const row = (o) => ({
  id: o._id, orderNumber: o.orderNumber, name: o.contact.name, email: o.contact.email, phone: o.contact.phone,
  city: o.address.city, items: o.items.reduce((n, it) => n + it.qty, 0), firstImg: o.items[0]?.img,
  total: o.total, status: o.status, payment: o.payment.status, method: o.payment.method, awb: o.shipment?.awb || '', createdAt: o.createdAt,
});

const detail = (o) => {
  const { accessKey, __v, ...rest } = o.toObject(); // eslint-disable-line no-unused-vars
  return { ...rest, id: o._id, nextStatuses: NEXT_STATUS[o.status] ?? [] };
};

async function load(req, res) {
  const id = String(req.params.id);
  const order = mongoose.isValidObjectId(id) ? await Order.findById(id) : await Order.findOne({ orderNumber: id.toUpperCase() });
  if (!order) res.status(404).json({ error: 'Order not found' });
  return order;
}

const done = (res, order, extra = {}) => res.json({ order: detail(order), ...extra });
const providerError = (res, err) => res.status(502).json({ error: err.message || 'Provider error' });

async function pkgFrom(body) {
  const d = defaultPackage(await getSettings());
  const num = (v, def, max) => { const n = Number(v); return n > 0 && n <= max ? n : def; };
  return { weight: num(body?.weight, d.weight, 50), length: num(body?.length, d.length, 200), breadth: num(body?.breadth, d.breadth, 200), height: num(body?.height, d.height, 200) };
}

const withShipment = (handler) => async (req, res, next) => {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (!order.shipment?.shipmentId || order.shipment.cancelledAt) return res.status(400).json({ error: 'Create the Shiprocket shipment first.' });
    return await handler(order, req, res);
  } catch (err) {
    if (err.message?.startsWith('Shiprocket')) return providerError(res, err);
    return next(err);
  }
};

export async function listOrders(req, res, next) {
  try {
    const p = paging(req);
    const f = filterFrom(req.query);
    const [items, total, counts] = await Promise.all([
      Order.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
      Order.countDocuments(f),
      Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    return res.json({ ...listResult(items.map(row), total, p), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
  } catch (err) {
    return next(err);
  }
}

export async function exportOrdersCsv(req, res, next) {
  try {
    const list = await Order.find(filterFrom(req.query)).sort({ createdAt: -1 }).limit(5000);
    await logActivity(req, 'orders.export', '', `Exported ${list.length} orders`);
    return sendCsv(res, `prakritik-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Order', 'Date', 'Customer', 'Email', 'Phone', 'City', 'State', 'PIN', 'Items', 'Subtotal', 'Shipping', 'GST', 'Total', 'Method', 'Payment', 'Status', 'AWB', 'Courier'],
      list.map((o) => [o.orderNumber, o.createdAt, o.contact.name, o.contact.email, o.contact.phone, o.address.city, o.address.state, o.address.pincode,
        o.items.map((i) => `${i.name} x${i.qty}`).join('; '), o.subtotal, o.shipping, o.gst, o.total, o.payment.method, o.payment.status, o.status,
        o.shipment?.awb || '', o.shipment?.courierName || '']));
  } catch (err) {
    return next(err);
  }
}

export async function getOrder(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    const settings = await getSettings();
    return res.json({
      order: detail(order),
      invoice: {
        storeName: settings.general.siteName, gstin: settings.tax.gstin, address: settings.tax.invoiceAddress,
        email: settings.contact.email, phone: settings.contact.phone, taxLabel: settings.tax.label, state: settings.tax.state, logo: settings.branding.siteLogo,
      },
      defaultPackage: defaultPackage(settings),
      shiprocketLive: shiprocket.shiprocketLive(),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    const status = String(req.body?.status || '');
    const note = str(req.body?.note, 300);
    if (!(NEXT_STATUS[order.status] ?? []).includes(status)) {
      return res.status(400).json({ error: `Can't move an order from "${ORDER_STATUSES[order.status]}" to "${ORDER_STATUSES[status] || status}".` });
    }
    if (status === 'cancelled' && order.shipment?.awb && !order.shipment.cancelledAt) {
      return res.status(400).json({ error: 'Cancel the Shiprocket shipment first (Shipping card), then cancel the order.' });
    }
    const from = order.status;
    order.status = status;
    if (status === 'cancelled' || status === 'returned') await restoreStock(order);
    if (status === 'placed') {
      // Staff confirming an unpaid online order by hand: take stock now and
      // flag any product that no longer has enough (see deductStock).
      const { short } = await deductStock(order);
      if (short.length) order.history.push({ status, note: `Not enough stock for: ${short.join(', ')}` });
    }
    if (status === 'delivered' && order.payment.method === 'cod' && order.payment.status === 'pending') {
      order.payment.status = 'paid';
      order.payment.paidAt = new Date();
    }
    order.history.push({ status, note: note || `Marked ${status} by ${req.staff.name}` });
    await order.save();
    await logActivity(req, 'order.status', order.orderNumber, `${ORDER_STATUSES[from]} → ${ORDER_STATUSES[status]}${note ? ` (${note})` : ''}`);
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function addOrderNote(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    const text = str(req.body?.text, 1000);
    if (text.length < 2) return res.status(400).json({ error: 'Write a note first.' });
    order.adminNotes.push({ text, by: req.staff.name });
    await order.save();
    await logActivity(req, 'order.note', order.orderNumber, 'Added an internal note');
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function updateOrderAddress(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (order.shipment?.awb && !order.shipment.cancelledAt) return res.status(400).json({ error: 'The parcel already has an AWB. Cancel the shipment before changing the address.' });
    const a = req.body?.address ?? {};
    const address = { line1: str(a.line1, 150), line2: str(a.line2, 150), city: str(a.city, 60), state: str(a.state, 60), pincode: str(a.pincode, 6) };
    if (address.line1.length < 5 || address.city.length < 2 || address.state.length < 2 || !PINCODE_RE.test(address.pincode)) {
      return res.status(400).json({ error: 'Please fill the full address with a valid 6-digit PIN code.' });
    }
    order.address = address;
    order.history.push({ status: order.status, note: `Delivery address updated by ${req.staff.name}` });
    await order.save();
    await logActivity(req, 'order.address', order.orderNumber, 'Changed the delivery address');
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function markCodPaid(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (order.payment.method !== 'cod' || order.payment.status === 'paid') return res.status(400).json({ error: 'Only unpaid Cash on Delivery orders can be marked paid.' });
    order.payment.status = 'paid';
    order.payment.paidAt = new Date();
    order.history.push({ status: order.status, note: `COD payment received (marked by ${req.staff.name})` });
    await order.save();
    await logActivity(req, 'payment.cod', order.orderNumber, 'Marked COD as paid');
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function getLivePayment(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (order.payment.method !== 'razorpay' || !order.payment.razorpayPaymentId) return res.json({ payment: null });
    if (!razorpayEnabled()) return res.status(503).json({ error: 'Razorpay keys are not set in server/.env.' });
    try {
      const p = await fetchPayment(order.payment.razorpayPaymentId);
      return res.json({
        payment: {
          id: p.id, status: p.status, method: p.method, amount: p.amount / 100, fee: (p.fee || 0) / 100, tax: (p.tax || 0) / 100,
          bank: p.bank, wallet: p.wallet, vpa: p.vpa, cardNetwork: p.card?.network, cardLast4: p.card?.last4,
          email: p.email, contact: p.contact, amountRefunded: (p.amount_refunded || 0) / 100, createdAt: new Date(p.created_at * 1000),
          errorDescription: p.error_description,
        },
      });
    } catch (err) {
      return providerError(res, err);
    }
  } catch (err) {
    return next(err);
  }
}

export async function refundOrder(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (order.payment.method !== 'razorpay' || !['paid', 'partially_refunded'].includes(order.payment.status)) {
      return res.status(400).json({ error: 'Only paid Razorpay orders can be refunded here.' });
    }
    if (!razorpayEnabled()) return res.status(503).json({ error: 'Razorpay keys are not set in server/.env.' });
    const left = Math.round((order.total - (order.payment.refundedAmount || 0)) * 100) / 100;
    const amount = req.body?.amount ? Math.round(Number(req.body.amount) * 100) / 100 : left;
    const reason = str(req.body?.reason, 200);
    if (!(amount > 0 && amount <= left)) return res.status(400).json({ error: `Refund must be between ₹1 and ₹${left}.` });

    let r;
    try { r = await refundPayment(order.payment.razorpayPaymentId, amount, { order: order.orderNumber, reason }); } catch (err) { return providerError(res, err); }
    order.payment.refunds.push({ refundId: r.id, amount, status: r.status, reason, by: req.staff.name });
    order.payment.refundedAmount = Math.round(((order.payment.refundedAmount || 0) + amount) * 100) / 100;
    order.payment.status = order.payment.refundedAmount >= order.total ? 'refunded' : 'partially_refunded';
    order.history.push({ status: order.status, note: `Refund of ₹${amount} started by ${req.staff.name}${reason ? `: ${reason}` : ''}` });
    await order.save();
    await logActivity(req, 'payment.refund', order.orderNumber, `Refunded ₹${amount}${reason ? ` (${reason})` : ''}`);
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function createShipment(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    if (['awaiting_payment', 'cancelled', 'returned', 'delivered'].includes(order.status)) return res.status(400).json({ error: 'This order can not be shipped in its current status.' });
    if (order.shipment?.shipmentId && !order.shipment.cancelledAt) return res.status(400).json({ error: 'A shipment already exists for this order.' });
    const pkg = await pkgFrom(req.body);
    let r;
    try { r = await shiprocket.createShipment(order, pkg); } catch (err) { return providerError(res, err); }
    order.shipment = { provider: 'shiprocket', mock: !!r.mock, srOrderId: r.order_id, shipmentId: r.shipment_id, package: pkg, events: [] };
    order.history.push({ status: order.status, note: `Shiprocket shipment created${r.mock ? ' (mock)' : ''}` });
    await order.save();
    await logActivity(req, 'shipping.create', order.orderNumber, `Created Shiprocket shipment ${r.shipment_id}${r.mock ? ' (mock)' : ''}`);
    return done(res, order);
  } catch (err) {
    return next(err);
  }
}

export async function getCouriers(req, res, next) {
  try {
    const order = await load(req, res);
    if (!order) return undefined;
    const weight = order.shipment?.package?.weight || (await getSettings()).shipping.packageWeight;
    try {
      const r = await shiprocket.checkServiceability({
        deliveryPincode: order.address.pincode, weight, cod: order.payment.method === 'cod' && order.payment.status !== 'paid', declaredValue: order.total,
      });
      return res.json(r);
    } catch (err) {
      return providerError(res, err);
    }
  } catch (err) {
    return next(err);
  }
}

export const assignAwb = withShipment(async (order, req, res) => {
  if (order.shipment.awb) return res.status(400).json({ error: 'AWB already assigned.' });
  const courierId = Number(req.body?.courierId) || undefined;
  const r = await shiprocket.assignAwb(order.shipment.shipmentId, courierId);
  Object.assign(order.shipment, { awb: r.awb, courierName: r.courierName, courierId: r.courierId, lastStatus: 'AWB ASSIGNED' });
  if (['placed', 'confirmed'].includes(order.status)) order.status = 'packed';
  order.history.push({ status: order.status, note: `AWB ${r.awb} assigned (${r.courierName})` });
  await order.save();
  await logActivity(req, 'shipping.awb', order.orderNumber, `AWB ${r.awb} via ${r.courierName}`);
  return done(res, order);
});

export const schedulePickup = withShipment(async (order, req, res) => {
  if (!order.shipment.awb) return res.status(400).json({ error: 'Assign an AWB first.' });
  const r = await shiprocket.schedulePickup(order.shipment.shipmentId);
  order.shipment.pickupScheduledAt = r.pickupScheduledAt;
  order.shipment.lastStatus = 'PICKUP SCHEDULED';
  order.history.push({ status: order.status, note: `Pickup scheduled for ${new Date(r.pickupScheduledAt).toLocaleDateString('en-IN')}` });
  await order.save();
  await logActivity(req, 'shipping.pickup', order.orderNumber, 'Scheduled courier pickup');
  return done(res, order);
});

export const generateLabel = withShipment(async (order, req, res) => {
  if (!order.shipment.awb) return res.status(400).json({ error: 'Assign an AWB first.' });
  const r = await shiprocket.generateLabel(order.shipment.shipmentId);
  order.shipment.labelUrl = r.url;
  await order.save();
  return done(res, order, { url: r.url, mock: !!r.mock });
});

export const generateManifest = withShipment(async (order, req, res) => {
  if (!order.shipment.awb) return res.status(400).json({ error: 'Assign an AWB first.' });
  const r = await shiprocket.generateManifest(order.shipment.shipmentId);
  order.shipment.manifestUrl = r.url;
  await order.save();
  return done(res, order, { url: r.url, mock: !!r.mock });
});

export const trackShipment = withShipment(async (order, req, res) => {
  if (!order.shipment.awb) return res.status(400).json({ error: 'No AWB yet.' });
  const r = await shiprocket.trackAwb(order.shipment.awb);
  order.shipment.lastStatus = r.status || order.shipment.lastStatus;
  if (r.trackUrl) order.shipment.trackUrl = r.trackUrl;
  order.shipment.events = r.events.slice(0, 50);
  await order.save();
  return done(res, order);
});

export const cancelShipment = withShipment(async (order, req, res) => {
  await shiprocket.cancelShipment(order.shipment.srOrderId);
  order.shipment.cancelledAt = new Date();
  order.shipment.lastStatus = 'CANCELLED';
  if (order.status === 'packed') order.status = 'confirmed';
  order.history.push({ status: order.status, note: `Shiprocket shipment cancelled by ${req.staff.name}` });
  await order.save();
  await logActivity(req, 'shipping.cancel', order.orderNumber, 'Cancelled the Shiprocket shipment');
  return done(res, order);
});
