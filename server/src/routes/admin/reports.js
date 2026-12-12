// server/src/routes/admin/reports.js
// -----------------------------------------------------------------------------
//   GET /            ?days=7|30|90 or ?from=&to=   summary for the period
//   GET /export.csv  same period, one row per day
// Numbers:
//   booked    value of all orders placed (not cancelled)
//   paid      value of orders with money received, minus refunds
//   pending   value still to be collected (COD not delivered / unpaid)
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Order } from '../../models/Order.js';
import { can } from '../../middleware/adminSession.js';
import { dateRange, sendCsv } from '../../lib/adminHelpers.js';

const router = Router();

async function build(from, to) {
  const match = { createdAt: { $gte: from, $lte: to } };
  const paidExpr = { $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, { $subtract: ['$total', { $ifNull: ['$payment.refundedAmount', 0] }] }, 0] };
  const [byPayment, byStatus, byMethod, daily, byCategory, byState] = await Promise.all([
    Order.aggregate([{ $match: match }, { $group: { _id: '$payment.status', orders: { $sum: 1 }, value: { $sum: '$total' } } }]),
    Order.aggregate([{ $match: match }, { $group: { _id: '$status', orders: { $sum: 1 }, value: { $sum: '$total' } } }]),
    Order.aggregate([{ $match: { ...match, status: { $ne: 'awaiting_payment' } } }, { $group: { _id: '$payment.method', orders: { $sum: 1 }, value: { $sum: '$total' } } }]),
    Order.aggregate([
      { $match: { ...match, status: { $ne: 'awaiting_payment' } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } }, orders: { $sum: 1 }, booked: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0] } }, paid: { $sum: paidExpr }, gst: { $sum: '$gst' }, refunds: { $sum: { $ifNull: ['$payment.refundedAmount', 0] } } } },
      { $sort: { _id: -1 } },
    ]),
    Order.aggregate([
      { $match: { ...match, status: { $nin: ['cancelled', 'awaiting_payment'] } } },
      { $unwind: '$items' },
      { $lookup: { from: 'products', localField: 'items.slug', foreignField: 'slug', as: 'p' } },
      { $group: { _id: { $ifNull: [{ $first: '$p.category' }, 'other'] }, units: { $sum: '$items.qty' }, value: { $sum: { $multiply: ['$items.qty', '$items.price'] } } } },
      { $lookup: { from: 'categories', localField: '_id', foreignField: 'slug', as: 'c' } },
      { $project: { units: 1, value: 1, name: { $ifNull: [{ $first: '$c.name' }, '$_id'] } } },
      { $sort: { value: -1 } },
    ]),
    Order.aggregate([
      { $match: { ...match, status: { $nin: ['cancelled', 'awaiting_payment'] } } },
      { $group: { _id: '$address.state', orders: { $sum: 1 }, value: { $sum: '$total' } } },
      { $sort: { value: -1 } },
      { $limit: 10 },
    ]),
  ]);

  const sum = (rows, k) => rows.reduce((n, r) => n + (r[k] || 0), 0);
  const pay = Object.fromEntries(byPayment.map((r) => [r._id, { orders: r.orders, value: r.value }]));
  return {
    range: { from, to },
    totals: {
      orders: sum(daily, 'orders'),
      booked: sum(daily, 'booked'),
      paid: sum(daily, 'paid'),
      gst: sum(daily, 'gst'),
      refunds: sum(daily, 'refunds'),
      pending: pay.pending?.value || 0,
      paidOrders: (pay.paid?.orders || 0) + (pay.partially_refunded?.orders || 0),
    },
    byPayment: pay,
    byStatus: Object.fromEntries(byStatus.map((r) => [r._id, { orders: r.orders, value: r.value }])),
    byMethod: Object.fromEntries(byMethod.map((r) => [r._id, { orders: r.orders, value: r.value }])),
    byCategory: byCategory.map((r) => ({ slug: r._id, name: r.name, units: r.units, value: r.value })),
    byState: byState.map((r) => ({ state: r._id, orders: r.orders, value: r.value })),
    daily: daily.map((d) => ({ date: d._id, orders: d.orders, booked: d.booked, paid: d.paid, gst: d.gst, refunds: d.refunds })),
  };
}

router.get('/', can('reports.view'), async (req, res, next) => {
  try {
    const { from, to } = dateRange(req, 30);
    return res.json(await build(from, to));
  } catch (err) {
    return next(err);
  }
});

router.get('/export.csv', can('reports.export'), async (req, res, next) => {
  try {
    const { from, to } = dateRange(req, 30);
    const r = await build(from, to);
    return sendCsv(res, `prakritik-report-${r.range.from.toISOString().slice(0, 10)}-to-${r.range.to.toISOString().slice(0, 10)}.csv`,
      ['Date', 'Orders', 'Booked value', 'Paid value', 'GST in totals', 'Refunds'],
      r.daily.map((d) => [d.date, d.orders, d.booked, d.paid, d.gst, d.refunds]));
  } catch (err) {
    return next(err);
  }
});

export default router;
