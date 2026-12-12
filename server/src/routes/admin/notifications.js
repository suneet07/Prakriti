// server/src/routes/admin/notifications.js
// -----------------------------------------------------------------------------
// The bell in the admin top bar.
//   GET  /              latest 50 (+ unread count)  ?unread=1
//   POST /:id/read      mark one as read (for me)
//   POST /read-all      mark all as read (for me)
// Each notification names the permission needed to see it, so an order
// manager is not told about blog comments and so on. Read state is per staff.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Notification } from '../../models/content.js';

const router = Router();

/* Only notifications this person may see. */
const mine = (req) => ({ $or: [{ permission: '' }, { permission: { $in: [...req.permissions] } }] });
const pub = (n, me) => ({ id: String(n._id), type: n.type, title: n.title, body: n.body, link: n.link, createdAt: n.createdAt, read: n.readBy.includes(me) });

router.get('/', async (req, res, next) => {
  try {
    const me = String(req.staff._id);
    const q = mine(req);
    if (req.query.unread) q.readBy = { $ne: me };
    const [items, unread] = await Promise.all([
      Notification.find(q).sort({ createdAt: -1 }).limit(Math.min(100, Number(req.query.limit) || 50)),
      Notification.countDocuments({ ...mine(req), readBy: { $ne: me } }),
    ]);
    return res.json({ items: items.map((n) => pub(n, me)), unread });
  } catch (err) { return next(err); }
});

router.post('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany({ ...mine(req), readBy: { $ne: String(req.staff._id) } }, { $addToSet: { readBy: String(req.staff._id) } });
    return res.json({ ok: true, unread: 0 });
  } catch (err) { return next(err); }
});

router.post('/:id/read', async (req, res, next) => {
  try {
    await Notification.updateOne({ _id: req.params.id }, { $addToSet: { readBy: String(req.staff._id) } }).catch(() => null);
    return res.json({ ok: true });
  } catch (err) { return next(err); }
});

export default router;
