// server/src/controllers/admin/activity.controller.js
// -----------------------------------------------------------------------------
// Admin activity log handler (GET /api/admin/activity).
// -----------------------------------------------------------------------------
import { Activity } from '../../models/Activity.js';
import { paging, listResult, searchRegex } from '../../lib/adminHelpers.js';

export async function listActivity(req, res, next) {
  try {
    const p = paging(req, 30);
    const f = {};
    if (req.query.action) f.action = new RegExp(`^${String(req.query.action).replace(/[^a-z_.]/g, '')}`);
    if (req.query.staff) f.staff = String(req.query.staff);
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ detail: rx }, { target: rx }, { staffName: rx }];
    const [items, total] = await Promise.all([
      Activity.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit),
      Activity.countDocuments(f),
    ]);
    return res.json(listResult(items.map((a) => ({ id: a._id, staffName: a.staffName, action: a.action, target: a.target, detail: a.detail, createdAt: a.createdAt })), total, p));
  } catch (err) {
    return next(err);
  }
}
