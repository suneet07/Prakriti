// server/src/routes/reviews.js
// -----------------------------------------------------------------------------
//   GET  /api/reviews?product=slug   reviews for one product (newest first)
//   GET  /api/reviews/latest         latest good reviews (home page strip)
//   POST /api/reviews                write / update your review (signed in)
// "verified" is set when the reviewer has an order containing the product.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { productBySlug } from '../catalog.js';
import { checker, str } from '../lib/validate.js';

const router = Router();

// "Meera Sharma" -> "Meera S."
const shortName = (full) => {
  const [first, ...rest] = String(full || 'Customer').trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};

router.get('/latest', async (req, res, next) => {
  try {
    // hidden: true = hidden by staff in the admin panel (Reviews page)
    const list = await Review.find({ rating: { $gte: 4 }, hidden: { $ne: true } }).sort({ createdAt: -1 }).limit(8);
    const reviews = await Promise.all(list.map(async (r) => {
      const p = await productBySlug(r.product);
      return { ...r.toPublic(), productName: p?.name, productImg: p?.img };
    }));
    return res.json({ reviews });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const slug = str(req.query.product, 120);
    if (!(await productBySlug(slug))) return res.status(404).json({ error: 'Unknown product' });
    const list = await Review.find({ product: slug, hidden: { $ne: true } }).sort({ createdAt: -1 }).limit(50);
    return res.json({ reviews: list.map((r) => r.toPublic()) });
  } catch (err) {
    return next(err);
  }
});

router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 10 }), requireAuth, async (req, res, next) => {
  try {
    const b = req.body ?? {};
    const slug = str(b.product, 120);
    const rating = Math.round(Number(b.rating));
    const title = str(b.title, 80);
    const body = str(b.body, 1000);
    const v = checker();
    v.need('product', !!(await productBySlug(slug)), 'Unknown product.');
    v.need('rating', rating >= 1 && rating <= 5, 'Please choose 1 to 5 stars.');
    v.need('title', title.length >= 2, 'Please add a short title.');
    if (!v.ok) return v.fail(res);

    const bought = await Order.exists({
      'items.slug': slug,
      'payment.status': { $ne: 'failed' },
      $or: [{ user: req.user._id }, { 'contact.email': req.user.email }],
    });
    const review = await Review.findOneAndUpdate(
      { product: slug, user: req.user._id },
      { $set: { name: shortName(req.user.name), rating, title, body, verified: !!bought } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    return res.status(201).json({ review: review.toPublic() });
  } catch (err) {
    return next(err);
  }
});

export default router;
