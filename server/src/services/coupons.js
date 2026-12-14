// server/src/services/coupons.js
// -----------------------------------------------------------------------------
// Coupon rules, used by POST /api/coupons/validate (checkout "Apply") and by
// order creation (which checks again: the browser's word is never trusted).
// -----------------------------------------------------------------------------
import { Coupon } from '../models/content.js';
import { Order } from '../models/Order.js';

/** Discount in ₹ a coupon gives on an item subtotal. */
export function discountFor(c, subtotal) {
  let d = c.type === 'percent' ? (subtotal * c.value) / 100 : c.value;
  if (c.type === 'percent' && c.maxDiscount > 0) d = Math.min(d, c.maxDiscount);
  return Math.max(0, Math.min(subtotal, Math.round(d)));
}

/**
 * Check a code against a cart. Returns { coupon, discount } or { error }.
 *   email: the customer's email (for "uses per customer"), optional
 */
export async function checkCoupon(code, subtotal, email = '') {
  const clean = String(code || '').trim().toUpperCase().slice(0, 30);
  if (!clean) return { error: 'Enter a coupon code.' };
  const c = await Coupon.findOne({ code: clean, deletedAt: null });
  const now = new Date();
  if (!c || !c.active) return { error: 'This coupon code is not valid.' };
  if (c.validFrom && c.validFrom > now) return { error: 'This coupon is not active yet.' };
  if (c.validUntil && c.validUntil < now) return { error: 'This coupon has expired.' };
  if (c.maxUses > 0 && c.uses >= c.maxUses) return { error: 'This coupon has been fully used.' };
  if (subtotal < c.minOrder) return { error: `Add items worth ₹${(c.minOrder - subtotal).toLocaleString('en-IN')} more to use this coupon (minimum ₹${c.minOrder.toLocaleString('en-IN')}).` };
  if (c.perCustomer > 0 && email) {
    const used = await Order.countDocuments({ 'coupon.code': c.code, 'contact.email': email.toLowerCase(), status: { $nin: ['cancelled'] } });
    if (used >= c.perCustomer) return { error: 'You have already used this coupon.' };
  }
  return { coupon: c, discount: discountFor(c, subtotal) };
}

/** Count one use, only if still under the limit (two orders racing can't both win the last use). */
export async function redeemCoupon(c) {
  const r = await Coupon.updateOne({ _id: c._id, $or: [{ maxUses: 0 }, { uses: { $lt: c.maxUses } }] }, { $inc: { uses: 1 } });
  return r.modifiedCount === 1;
}

/** Give one use back (the order that used it could not be saved). */
export async function releaseCoupon(c) {
  await Coupon.updateOne({ _id: c._id, uses: { $gt: 0 } }, { $inc: { uses: -1 } });
}
