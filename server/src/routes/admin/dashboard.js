// server/src/routes/admin/dashboard.js
// -----------------------------------------------------------------------------
// GET /api/admin/dashboard?days=30
// Everything the dashboard page shows, in ONE call (fast first paint):
//   kpis          revenue, orders, average order value, customers, products,
//                 each with the change vs the previous period of the same length
//   series        revenue + orders per day (for the chart)
//   pipeline      orders per status
//   payments      paid / pending / failed / refunded counts
//   recentOrders  last 6 orders
//   topProducts   best sellers in the period
//   lowStock      active products at or below their low-stock level
//   inbox         new quotes + unhandled messages
// "Revenue" = paid orders (Razorpay paid, or COD marked paid) minus refunds.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { User } from '../../models/User.js';
import { Quote } from '../../models/Quote.js';
import { Message } from '../../models/Message.js';
import { can } from '../../middleware/adminSession.js';
import { dateRange } from '../../lib/adminHelpers.js';

const router = Router();

/* Sum of revenue and count of orders between two dates. */
async function totals(from, to) {
  const [row] = await Order.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to }, status: { $ne: 'awaiting_payment' } } },
    {
      $group: {
        _id: null,
        orders: { $sum: 1 },
        revenue: {
          $sum: {
            $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, { $subtract: ['$total', { $ifNull: ['$payment.refundedAmount', 0] }] }, 0],
          },
        },
        paidOrders: { $sum: { $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, 1, 0] } },
        bookedValue: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0] } },
      },
    },
  ]);
  return row ?? { orders: 0, revenue: 0, paidOrders: 0, bookedValue: 0 };
}

/* % change, rounded (null when there was nothing before). */
const change = (now, before) => (before ? Math.round(((now - before) / before) * 100) : null);

router.get('/', can('dashboard.view'), async (req, res, next) => {
  try {
    const { from, to } = dateRange(req, 30);
    const span = to - from;
    const prevFrom = new Date(from.getTime() - span - 1);
    const prevTo = new Date(from.getTime() - 1);

    const [cur, prev, customersNow, customersPrev, customersTotal] = await Promise.all([
      totals(from, to),
      totals(prevFrom, prevTo),
      User.countDocuments({ createdAt: { $gte: from, $lte: to } }),
      User.countDocuments({ createdAt: { $gte: prevFrom, $lte: prevTo } }),
      User.countDocuments(),
    ]);

    // Day-by-day series (IST, so "today" matches the shop's clock).
    const daily = await Order.aggregate([
      { $match: { createdAt: { $gte: from, $lte: to }, status: { $ne: 'awaiting_payment' } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          orders: { $sum: 1 },
          revenue: { $sum: { $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, { $subtract: ['$total', { $ifNull: ['$payment.refundedAmount', 0] }] }, 0] } },
          booked: { $sum: { $cond: [{ $ne: ['$status', 'cancelled'] }, '$total', 0] } },
        },
      },
    ]);
    const byDay = new Map(daily.map((d) => [d._id, d]));
    const series = [];
    for (let t = from.getTime(); t <= to.getTime(); t += 86400e3) {
      const key = new Date(t).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
      const d = byDay.get(key);
      series.push({ date: key, revenue: d?.revenue ?? 0, booked: d?.booked ?? 0, orders: d?.orders ?? 0 });
    }

    const [pipelineRows, paymentRows, recent, top, lowStock, activeProducts, newQuotes, newMessages] = await Promise.all([
      Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
      Order.aggregate([{ $match: { createdAt: { $gte: from, $lte: to } } }, { $group: { _id: '$payment.status', n: { $sum: 1 }, value: { $sum: '$total' } } }]),
      Order.find().sort({ createdAt: -1 }).limit(6),
      Order.aggregate([
        { $match: { createdAt: { $gte: from, $lte: to }, status: { $nin: ['cancelled', 'awaiting_payment'] } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.slug', name: { $first: '$items.name' }, img: { $first: '$items.img' }, units: { $sum: '$items.qty' }, sales: { $sum: { $multiply: ['$items.qty', '$items.price'] } } } },
        { $sort: { units: -1 } },
        { $limit: 5 },
      ]),
      Product.find({ deletedAt: null, status: 'active', $expr: { $lte: ['$stock', '$lowStockAt'] } }).sort({ stock: 1 }).limit(8),
      Product.countDocuments({ deletedAt: null, status: 'active' }),
      Quote.countDocuments({ status: 'new' }),
      Message.countDocuments({ handled: false }),
    ]);

    return res.json({
      range: { from, to },
      kpis: {
        revenue: { value: cur.revenue, change: change(cur.revenue, prev.revenue) },
        orders: { value: cur.orders, change: change(cur.orders, prev.orders) },
        aov: { value: cur.paidOrders ? Math.round(cur.revenue / cur.paidOrders) : 0, change: change(cur.paidOrders ? cur.revenue / cur.paidOrders : 0, prev.paidOrders ? prev.revenue / prev.paidOrders : 0) },
        customers: { value: customersTotal, new: customersNow, change: change(customersNow, customersPrev) },
        products: { value: activeProducts, lowStock: lowStock.length },
        bookedValue: cur.bookedValue,
      },
      series,
      pipeline: Object.fromEntries(pipelineRows.map((r) => [r._id, r.n])),
      payments: Object.fromEntries(paymentRows.map((r) => [r._id, { count: r.n, value: r.value }])),
      recentOrders: recent.map((o) => ({
        id: o._id, orderNumber: o.orderNumber, name: o.contact.name, email: o.contact.email,
        total: o.total, status: o.status, payment: o.payment.status, method: o.payment.method, createdAt: o.createdAt,
      })),
      topProducts: top.map((t) => ({ slug: t._id, name: t.name, img: t.img, units: t.units, sales: t.sales })),
      lowStock: lowStock.map((p) => ({ id: p._id, slug: p.slug, name: p.name, img: p.img, stock: p.stock, lowStockAt: p.lowStockAt })),
      inbox: { quotes: newQuotes, messages: newMessages },
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
