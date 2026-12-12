// server/src/services/catalog.js
// -----------------------------------------------------------------------------
// Products and prices for ORDERS come from MongoDB (the admin panel edits
// them), so the browser can never set its own price: every order is re-priced
// here. Money rules (delivery fee, GST, limits) are shared with the React app:
//   src/lib/pricing.js
// Only ACTIVE, not-deleted products in an active category can be ordered.
// -----------------------------------------------------------------------------
import { MAX_QTY_PER_ITEM, totalsFor } from '../../../src/lib/pricing.js';
import { Product } from '../models/Product.js';

export { totalsFor, MAX_QTY_PER_ITEM };

/** One orderable product by slug (null when missing, hidden or deleted). */
export async function productBySlug(slug) {
  if (typeof slug !== 'string' || !slug) return null;
  return Product.findOne({ slug, status: 'active', deletedAt: null });
}

export const PERSONALIZATION_LIMITS = { names: 60, message: 200 };

/**
 * Take stock off for an order's items (once). Called when an order is really
 * placed: straight away for COD, after payment for Razorpay. Never goes below 0.
 */
export async function deductStock(order) {
  if (order.stockDeducted) return;
  for (const it of order.items) {
    await Product.updateOne({ slug: it.slug }, [{ $set: { stock: { $max: [0, { $subtract: ['$stock', it.qty] }] } } }], { updatePipeline: true });
  }
  order.stockDeducted = true;
}

/** Put stock back (order cancelled / returned). */
export async function restoreStock(order) {
  if (!order.stockDeducted) return;
  for (const it of order.items) await Product.updateOne({ slug: it.slug }, { $inc: { stock: it.qty } });
  order.stockDeducted = false;
}
