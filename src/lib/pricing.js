// lib/pricing.js
// -----------------------------------------------------------------------------
// Money rules for the store, shared by the React app AND the Express server
// (server/src/catalog.js imports this file), so the total the customer sees is
// exactly the total the server charges.
//
// Rules copied from the old store's settings (Dec 2026):
//  - prices already INCLUDE 18% GST (we only show how much of it is GST)
//  - standard delivery: free on orders of ₹999 or more, otherwise ₹79
//  - 4–6 business days, Cash on Delivery has no extra fee
// -----------------------------------------------------------------------------

export const SHIPPING = {
  freeAbove: 999,      // ₹: orders at or above this ship free
  fee: 79,             // ₹: otherwise
  eta: '4–6 business days',
};

export const GST_RATE = 0.18;          // already included in every price
export const MAX_QTY_PER_ITEM = 10;    // keeps a single line sensible

/** Delivery charge for a given subtotal (₹). Empty cart = no delivery. */
export const shippingFor = (subtotal) => (subtotal <= 0 || subtotal >= SHIPPING.freeAbove ? 0 : SHIPPING.fee);

/** The GST portion contained in an inclusive amount, rounded to the rupee. */
export const gstIncluded = (amount) => Math.round(amount - amount / (1 + GST_RATE));

/** Full breakdown for a list of { price, qty }. */
export function totalsFor(lines) {
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;
  return { subtotal, shipping, total, gst: gstIncluded(total) };
}

/** Percent off MRP, rounded (e.g. 26). 0 when there is no discount. */
export const percentOff = (price, mrp) => (mrp > price ? Math.round((1 - price / mrp) * 100) : 0);

/** ₹1,399 style formatting (Indian digit grouping). */
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
