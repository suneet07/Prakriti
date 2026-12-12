// server/src/routes/admin/activity.js
// -----------------------------------------------------------------------------
//   GET /   activity log (?q=&action=&staff=&page=), newest first
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Activity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { paging, listResult, searchRegex } from '../../lib/adminHelpers.js';

const router = Router();

router.get('/', can('activity.view'), async (req, res, next) => {
  try {
    const p = paging(req, 30);
    const f = {};
    if (req.query.action) f.action = new RegExp(`^${String(req.query.action).replace(/[^a-z_.]/g, '')}`);
    if (req.query.staff) f.staff = String(req.query.staff);
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ detail: rx }, { target: rx }, { staffName: rx }];
    const [items, total] = await Promise.all([Activity.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit), Activity.countDocuments(f)]);
    return res.json(listResult(items.map((a) => ({ id: a._id, staffName: a.staffName, action: a.action, target: a.target, detail: a.detail, createdAt: a.createdAt })), total, p));
  } catch (err) {
    return next(err);
  }
});

export default router;
