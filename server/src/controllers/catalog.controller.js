// server/src/controllers/catalog.controller.js
// -----------------------------------------------------------------------------
// Public storefront catalogue handler (GET /api/catalog).
// Returns only active, non-deleted products inside active categories.
// -----------------------------------------------------------------------------
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';

export async function getCatalog(req, res, next) {
  try {
    const cats = await Category.find({ active: true }).sort({ sortOrder: 1, name: 1 });
    const catName = new Map(cats.map((c) => [c.slug, c.name]));
    const products = await Product.find({
      status: 'active',
      deletedAt: null,
      category: { $in: [...catName.keys()] },
    }).sort({ createdAt: -1 });

    // Count products per category (the shop filter shows "Candles 4").
    const counts = {};
    for (const p of products) counts[p.category] = (counts[p.category] || 0) + 1;

    res.set('Cache-Control', 'public, max-age=30');
    return res.json({
      categories: cats.map((c) => ({ slug: c.slug, name: c.name, count: counts[c.slug] || 0 })).filter((c) => c.count > 0),
      products: products.map((p) => p.toStore(catName.get(p.category))),
      featuredIds: products.filter((p) => p.featured).map((p) => p.id ?? p.slug),
    });
  } catch (err) {
    return next(err);
  }
}
