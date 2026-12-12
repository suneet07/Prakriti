// server/src/routes/catalog.js
// -----------------------------------------------------------------------------
// GET /api/catalog: the live catalogue for the storefront (Shop, Product page,
// Home, cart). Only active, not-deleted products in active categories.
// The React app starts with the built-in list (src/data/products.js) and
// swaps in this answer as soon as it arrives (src/context/CatalogContext.jsx),
// so the shop still works if the API is down.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const cats = await Category.find({ active: true }).sort({ sortOrder: 1, name: 1 });
    const catName = new Map(cats.map((c) => [c.slug, c.name]));
    const products = await Product.find({ status: 'active', deletedAt: null, category: { $in: [...catName.keys()] } }).sort({ createdAt: -1 });

    // Count products per category (the shop filter shows "Candles 4").
    const counts = {};
    for (const p of products) counts[p.category] = (counts[p.category] || 0) + 1;

    res.set('Cache-Control', 'public, max-age=30'); // tiny cache: admin edits show within 30 s
    return res.json({
      categories: cats.map((c) => ({ slug: c.slug, name: c.name, count: counts[c.slug] || 0 })).filter((c) => c.count > 0),
      products: products.map((p) => p.toStore(catName.get(p.category))),
      featuredIds: products.filter((p) => p.featured).map((p) => p.id ?? p.slug),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
