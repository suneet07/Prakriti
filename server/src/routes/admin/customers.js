// server/src/routes/admin/customers.js
// -----------------------------------------------------------------------------
//   GET /       customer accounts with order count + total spent (?q=&page=)
//   GET /:id    one customer with their orders
// Orders are matched by account OR by the same email (guest checkouts).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { User } from '../../models/User.js';
import { Order } from '../../models/Order.js';
import { can } from '../../middleware/adminSession.js';
import { paging, listResult, searchRegex, sendCsv } from '../../lib/adminHelpers.js';

const router = Router();

/* Orders count + spend per email, for a set of emails. */
async function statsFor(emails) {
  const rows = await Order.aggregate([
    { $match: { 'contact.email': { $in: emails }, status: { $ne: 'awaiting_payment' } } },
    {
      $group: {
        _id: '$contact.email',
        orders: { $sum: 1 },
        spent: { $sum: { $cond: [{ $in: ['$payment.status', ['paid', 'partially_refunded']] }, { $subtract: ['$total', { $ifNull: ['$payment.refundedAmount', 0] }] }, 0] } },
        lastOrderAt: { $max: '$createdAt' },
      },
    },
  ]);
  return new Map(rows.map((r) => [r._id, r]));
}

const pub = (u, s) => ({
  id: u._id, name: u.name, email: u.email, phone: u.phone, picture: u.picture, google: !!u.googleId,
  createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, orders: s?.orders || 0, spent: s?.spent || 0, lastOrderAt: s?.lastOrderAt,
});

router.get('/', can('customers.view'), async (req, res, next) => {
  try {
    const p = paging(req);
    const f = {};
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    const [users, total] = await Promise.all([User.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit), User.countDocuments(f)]);
    const stats = await statsFor(users.map((u) => u.email));
    return res.json(listResult(users.map((u) => pub(u, stats.get(u.email))), total, p));
  } catch (err) {
    return next(err);
  }
});

router.get('/export.csv', can('customers.view'), async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).limit(10000);
    const stats = await statsFor(users.map((u) => u.email));
    return sendCsv(res, 'prakritik-customers.csv', ['Name', 'Email', 'Phone', 'Google', 'Joined', 'Orders', 'Spent'],
      users.map((u) => { const s = pub(u, stats.get(u.email)); return [s.name, s.email, s.phone, s.google ? 'yes' : 'no', s.createdAt, s.orders, s.spent]; }));
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', can('customers.view'), async (req, res, next) => {
  try {
    const u = await User.findById(req.params.id).catch(() => null);
    if (!u) return res.status(404).json({ error: 'Customer not found' });
    const [stats, orders] = await Promise.all([
      statsFor([u.email]),
      Order.find({ $or: [{ user: u._id }, { 'contact.email': u.email }] }).sort({ createdAt: -1 }).limit(100),
    ]);
    return res.json({
      customer: pub(u, stats.get(u.email)),
      orders: orders.map((o) => ({ id: o._id, orderNumber: o.orderNumber, total: o.total, status: o.status, payment: o.payment.status, createdAt: o.createdAt, city: o.address.city })),
      addresses: [...new Map(orders.map((o) => [`${o.address.line1}|${o.address.pincode}`, o.address])).values()].slice(0, 5),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
