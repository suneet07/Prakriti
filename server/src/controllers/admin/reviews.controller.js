// server/src/controllers/admin/reviews.controller.js
// -----------------------------------------------------------------------------
// Admin customer reviews handlers (/api/admin/reviews).
// -----------------------------------------------------------------------------
import { Review } from '../../models/Review.js';
import { Product } from '../../models/Product.js';
import { logActivity } from '../../models/Activity.js';
import { paging, listResult, searchRegex } from '../../lib/adminHelpers.js';

const pub = (r, names) => ({ ...r.toPublic(), hidden: !!r.hidden, productName: names.get(r.product) || r.product });

export async function listReviews(req, res, next) {
  try {
    const p = paging(req);
    const f = {};
    const rating = Number(req.query.rating);
    if (rating >= 1 && rating <= 5) f.rating = rating;
    if (req.query.hidden === '1') f.hidden = true;
    if (req.query.hidden === '0') f.hidden = { $ne: true };
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ title: rx }, { body: rx }, { name: rx }, { product: rx }];
    const [items, total] = await Promise.all([Review.find(f).sort({ createdAt: -1 }).skip(p.skip).limit(p.limit), Review.countDocuments(f)]);
    const names = new Map((await Product.find({ slug: { $in: items.map((r) => r.product) } }, 'slug name')).map((x) => [x.slug, x.name]));
    return res.json(listResult(items.map((r) => pub(r, names)), total, p));
  } catch (err) {
    return next(err);
  }
}

export async function moderateReview(req, res, next) {
  try {
    const r = await Review.findByIdAndUpdate(req.params.id, { $set: { hidden: !!req.body?.hidden } }, { returnDocument: 'after' }).catch(() => null);
    if (!r) return res.status(404).json({ error: 'Review not found' });
    await logActivity(req, 'review.moderate', r.product, `${r.hidden ? 'Hid' : 'Showed'} review "${r.title}"`);
    return res.json({ review: pub(r, new Map()) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteReview(req, res, next) {
  try {
    const r = await Review.findByIdAndDelete(req.params.id).catch(() => null);
    if (!r) return res.status(404).json({ error: 'Review not found' });
    await logActivity(req, 'review.delete', r.product, `Deleted review "${r.title}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
