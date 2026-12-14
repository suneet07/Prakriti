// server/src/controllers/reviews.controller.js
// -----------------------------------------------------------------------------
// Public customer reviews handlers:
//   listLatestReviews    GET  /api/reviews/latest
//   listProductReviews   GET  /api/reviews?product=slug
//   upsertReview         POST /api/reviews (signed in)
// -----------------------------------------------------------------------------
import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { productBySlug } from '../services/catalog.js';
import { checker, str } from '../lib/validate.js';

const shortName = (full) => {
  const [first, ...rest] = String(full || 'Customer').trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};

export async function listLatestReviews(req, res, next) {
  try {
    const list = await Review.find({ rating: { $gte: 4 }, hidden: { $ne: true } }).sort({ createdAt: -1 }).limit(8);
    const reviews = await Promise.all(list.map(async (r) => {
      const p = await productBySlug(r.product);
      return { ...r.toPublic(), productName: p?.name, productImg: p?.img };
    }));
    return res.json({ reviews });
  } catch (err) {
    return next(err);
  }
}

export async function listProductReviews(req, res, next) {
  try {
    const slug = str(req.query.product, 120);
    if (!(await productBySlug(slug))) return res.status(404).json({ error: 'Unknown product' });
    const list = await Review.find({ product: slug, hidden: { $ne: true } }).sort({ createdAt: -1 }).limit(50);
    return res.json({ reviews: list.map((r) => r.toPublic()) });
  } catch (err) {
    return next(err);
  }
}

export async function upsertReview(req, res, next) {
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

    // AUDIT FIX: "Verified buyer" only for a REAL order: not one still waiting
    // for online payment, not cancelled, not refunded. The checkout-email match
    // counts only for a verified email (see listMyOrders for why).
    const mine = [{ user: req.user._id }];
    if (req.user.emailVerified) mine.push({ 'contact.email': req.user.email });
    const bought = await Order.exists({
      'items.slug': slug,
      status: { $in: ['placed', 'confirmed', 'packed', 'shipped', 'delivered'] },
      'payment.status': { $nin: ['failed', 'refunded'] },
      $or: mine,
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
}
