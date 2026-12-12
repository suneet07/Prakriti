// server/src/controllers/admin/notifications.controller.js
// -----------------------------------------------------------------------------
// Admin notifications bell handlers (/api/admin/notifications).
// -----------------------------------------------------------------------------
import { Notification } from '../../models/content.js';

const mine = (req) => ({ $or: [{ permission: '' }, { permission: { $in: [...req.permissions] } }] });
const pub = (n, me) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, link: n.link, createdAt: n.createdAt, read: n.readBy.includes(me) });

export async function listNotifications(req, res, next) {
  try {
    const me = String(req.staff._id);
    const q = mine(req);
    if (req.query.unread) q.readBy = { $ne: me };
    const [items, unread] = await Promise.all([
      Notification.find(q).sort({ createdAt: -1 }).limit(Math.min(100, Number(req.query.limit) || 50)),
      Notification.countDocuments({ ...mine(req), readBy: { $ne: me } }),
    ]);
    return res.json({ items: items.map((n) => pub(n, me)), unread });
  } catch (err) {
    return next(err);
  }
}

export async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany({ ...mine(req), readBy: { $ne: String(req.staff._id) } }, { $addToSet: { readBy: String(req.staff._id) } });
    return res.json({ ok: true, unread: 0 });
  } catch (err) {
    return next(err);
  }
}

export async function markOneRead(req, res, next) {
  try {
    await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: String(req.staff._id) } }).catch(() => null);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
