// server/src/controllers/admin/enquiries.controller.js
// -----------------------------------------------------------------------------
// Admin corporate quotes & contact messages handlers (/api/admin/enquiries).
// -----------------------------------------------------------------------------
import { Quote } from '../../models/Quote.js';
import { Message } from '../../models/Message.js';
import { logActivity } from '../../models/Activity.js';
import { paging, listResult, searchRegex } from '../../lib/adminHelpers.js';

const QUOTE_STATUSES = ['new', 'contacted', 'quoted', 'won', 'lost'];

export async function listQuotes(req, res, next) {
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
}

export async function updateQuote(req, res, next) {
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
}

export async function deleteQuote(req, res, next) {
  try {
    const q = await Quote.findByIdAndDelete(req.params.id).catch(() => null);
    if (!q) return res.status(404).json({ error: 'Quote not found' });
    await logActivity(req, 'quote.delete', q.reference, `Deleted quote from ${q.company}`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function listMessages(req, res, next) {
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
}

export async function updateMessage(req, res, next) {
  try {
    const m = await Message.findByIdAndUpdate(req.params.id, { $set: { handled: !!req.body?.handled } }, { returnDocument: 'after' }).catch(() => null);
    if (!m) return res.status(404).json({ error: 'Message not found' });
    await logActivity(req, 'message.handled', m.email, `${m.handled ? 'Closed' : 'Reopened'} message from ${m.name}`);
    return res.json({ message: { ...m.toObject(), id: m._id } });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMessage(req, res, next) {
  try {
    const m = await Message.findByIdAndDelete(req.params.id).catch(() => null);
    if (!m) return res.status(404).json({ error: 'Message not found' });
    await logActivity(req, 'message.delete', m.email, `Deleted message from ${m.name}`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
