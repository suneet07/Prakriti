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
import { Category } from '../models/Category.js';

export { totalsFor, MAX_QTY_PER_ITEM };

/**
 * One orderable product by slug (null when missing, hidden or deleted).
 * AUDIT FIX: the product's CATEGORY must be active too. Before, a product in a
 * hidden category disappeared from the shop but could still be ordered (and
 * reviewed) by calling the API directly with its slug.
 */
export async function productBySlug(slug) {
  if (typeof slug !== 'string' || !slug) return null;
  const p = await Product.findOne({ slug, status: 'active', deletedAt: null });
  if (!p) return null;
  const catOk = await Category.exists({ slug: p.category, active: true });
  return catOk ? p : null;
}

export const PERSONALIZATION_LIMITS = { names: 60, message: 200 };

/**
 * Take stock off for an order's items (once). Called when an order is really
 * placed: straight away for COD, after payment for Razorpay.
 *
 * AUDIT FIX (overselling): the old version did "stock = max(0, stock - qty)"
 * for every line. Two customers buying the last piece at the same moment both
 * passed the stock check, both got their order, and stock silently stuck at 0.
 * Restoring a cancelled order then ADDED the full qty back, creating stock
 * that never existed. Now:
 *   - each line is taken with ONE atomic update that only matches while
 *     stock >= qty (MongoDB checks and decrements in a single step, so two
 *     requests can never both take the same last piece)
 *   - what was really taken is remembered on the line (item.stockTaken), and
 *     restoreStock() puts back exactly that amount
 *
 * opts.strict = true  (COD checkout): if any line can't be fully taken, every
 *                     line taken so far is put back and { ok: false } is
 *                     returned, so the order is refused before it exists.
 * opts.strict = false (already PAID online, or staff confirming): the money
 *                     is in, so we take what is left and return the names of
 *                     short items, so staff can be told to sort it out.
 * Returns { ok, short: [product names that did not have enough stock] }.
 */
export async function deductStock(order, { strict = false } = {}) {
  if (order.stockDeducted) return { ok: true, short: [] };
  const short = [];
  const taken = []; // lines already taken in this call (for the strict rollback)
  for (const it of order.items) {
    // Atomic "check and take": matches only while enough stock is left.
    const r = await Product.updateOne({ slug: it.slug, stock: { $gte: it.qty } }, { $inc: { stock: -it.qty } });
    if (r.modifiedCount === 1) {
      it.stockTaken = it.qty;
      taken.push(it);
      continue;
    }
    if (strict) {
      // Put back what this call already took, then refuse the order.
      for (const t of taken) { await Product.updateOne({ slug: t.slug }, { $inc: { stock: t.stockTaken } }); t.stockTaken = 0; }
      return { ok: false, short: [it.name] };
    }
    // Not strict: take whatever is left (never below 0) and remember how much.
    const before = await Product.findOneAndUpdate(
      { slug: it.slug },
      [{ $set: { stock: { $max: [0, { $subtract: ['$stock', it.qty] }] } } }],
      { updatePipeline: true, returnDocument: 'before' }
    );
    it.stockTaken = Math.min(it.qty, Math.max(0, before?.stock ?? 0));
    short.push(it.name);
  }
  order.stockDeducted = true;
  return { ok: true, short };
}

/**
 * Put stock back (order cancelled / returned).
 * AUDIT FIX: puts back only what deductStock() really took (item.stockTaken).
 * Orders placed before this fix have no stockTaken, so they fall back to qty.
 */
export async function restoreStock(order) {
  if (!order.stockDeducted) return;
  for (const it of order.items) {
    const back = it.stockTaken ?? it.qty;
    if (back > 0) await Product.updateOne({ slug: it.slug }, { $inc: { stock: back } });
    it.stockTaken = 0;
  }
  order.stockDeducted = false;
}
