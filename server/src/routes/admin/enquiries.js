// server/src/routes/admin/enquiries.js
// -----------------------------------------------------------------------------
// Corporate quote requests (/corporate-orders form) and Contact page messages.
//   GET    /quotes            ?status=&q=&page=
//   PATCH  /quotes/:id        { status }   new -> contacted -> quoted -> won / lost
//   DELETE /quotes/:id
//   GET    /messages          ?handled=0|1&q=&page=
//   PATCH  /messages/:id      { handled }
//   DELETE /messages/:id
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Quote } from '../../models/Quote.js';
import { Message } from '../../models/Message.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { paging, listResult, searchRegex } from '../../lib/adminHelpers.js';

const router = Router();
const QUOTE_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];

router.get('/quotes', can('enquiries.view'), async (req, res, next) => {
  try {
    const p = paging(req);
    const f = {};
    if (QUOTE_STATUSES.includes(req.query.status)) f.status = req.query.status;
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ name: rx }, { company: rx }, { email: rx }, { phone: rx }, { reference: rx }];
    const [items, total, counts] = await Promise.all([
      Quote.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
      Quote.countDocuments(f),
      Quote.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    return res.json({ ...listResult(items.map((q) => ({ ...q.toObject(), id: q._id })), total, p), counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/quotes/:id', can('enquiries.update'), async (req, res, next) => {
  try {
    const status = String(req.body?.status || '');
    if (!QUOTE_STATUSES.includes(status)) return res.status(400).json({ error: 'Unknown status' });
    const q = await Quote.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: 'after' }).catch(() => null);
    if (!q) return res.status(404).json({ error: 'Quote not found' });
    await logActivity(req, 'quote.status', q.reference, `${q.company}: ${status}`);
    return res.json({ quote: { ...q.toObject(), id: q._id } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/quotes/:id', can('enquiries.delete'), async (req, res, next) => {
  try {
    const q = await Quote.findByIdAndDelete(req.params.id).catch(() => null);
    if (!q) return res.status(404).json({ error: 'Quote not found' });
    await logActivity(req, 'quote.delete', q.reference, `Deleted quote from ${q.company}`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/messages', can('enquiries.view'), async (req, res, next) => {
  try {
    const p = paging(req);
    const f = {};
    if (req.query.handled === '0') f.handled = false;
    if (req.query.handled === '1') f.handled = true;
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ name: rx }, { email: rx }, { message: rx }, { orderNumber: rx }];
    const [items, total, open] = await Promise.all([
      Message.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
      Message.countDocuments(f),
      Message.countDocuments({ handled: false }),
    ]);
    return res.json({ ...listResult(items.map((m) => ({ ...m.toObject(), id: m._id })), total, p), open });
  } catch (err) {
    return next(err);
  }
});

router.patch('/messages/:id', can('enquiries.update'), async (req, res, next) => {
  try {
    const m = await Message.findByIdAndUpdate(req.params.id, { $set: { handled: !!req.body?.handled } }, { returnDocument: 'after' }).catch(() => null);
    if (!m) return res.status(404).json({ error: 'Message not found' });
    await logActivity(req, 'message.handled', m.email, `${m.handled ? 'Closed' : 'Reopened'} message from ${m.name}`);
    return res.json({ message: { ...m.toObject(), id: m._id } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/messages/:id', can('enquiries.delete'), async (req, res, next) => {
  try {
    const m = await Message.findByIdAndDelete(req.params.id).catch(() => null);
    if (!m) return res.status(404).json({ error: 'Message not found' });
    await logActivity(req, 'message.delete', m.email, `Deleted message from ${m.name}`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
