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

export const GST_RATE = 0.18;          // default slab, already included in every price
export const MAX_QTY_PER_ITEM = 10;    // keeps a single line sensible

/*
 * RULES: the money settings an admin can change (Admin > Settings > GST & tax,
 * Shipping methods, Payment methods). The server sends the live values in
 * GET /api/config, so the browser and the server always use the same numbers.
 * DEFAULT_RULES = how the store worked before those settings existed.
 */
export const DEFAULT_RULES = {
  gstEnabled: true,
  taxMode: 'inclusive',      // 'inclusive' (prices include GST) | 'exclusive' (GST added at checkout)
  gstRate: GST_RATE,         // used when a product has no slab of its own
  freeAbove: SHIPPING.freeAbove,
  fee: SHIPPING.fee,
  eta: SHIPPING.eta,
  expressEnabled: false,
  expressFee: 149,
  expressEta: '1–3 business days',
  codFee: 0,                 // extra charge for Cash on Delivery
  codMax: 0,                 // 0 = no limit on COD order value
};

/** Delivery charge for a given (after-discount) subtotal. Empty cart = no delivery. */
export const shippingFor = (subtotal, rules = DEFAULT_RULES, method = 'standard') => {
  if (subtotal <= 0) return 0;
  if (method === 'express' && rules.expressEnabled) return rules.expressFee;
  return subtotal >= rules.freeAbove ? 0 : rules.fee;
};

/** The GST portion contained in an inclusive amount, rounded to the rupee. */
export const gstIncluded = (amount, rate = GST_RATE) => Math.round(amount - amount / (1 + rate));

/**
 * Full breakdown for a list of { price, qty, gstRate? } (gstRate in %, e.g. 12).
 *   opts.discount  coupon discount in ₹ (taken off the item subtotal)
 *   opts.method    'standard' | 'express' delivery
 *   opts.cod       true when paying Cash on Delivery (adds the COD fee)
 */
export function totalsFor(lines, rules = DEFAULT_RULES, opts = {}) {
  const r = { ...DEFAULT_RULES, ...rules };
  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const discount = Math.min(subtotal, Math.max(0, Math.round(opts.discount || 0)));
  const net = subtotal - discount;
  const shipping = shippingFor(net, r, opts.method);
  const codFee = opts.cod ? r.codFee || 0 : 0;

  // GST per line, at the product's own slab (or the default), after the discount share.
  let gst = 0;
  if (r.gstEnabled && subtotal > 0) {
    const share = net / subtotal;
    for (const l of lines) {
      const rate = l.gstRate != null && l.gstRate !== '' ? Number(l.gstRate) / 100 : r.gstRate;
      const amount = l.price * l.qty * share;
      gst += r.taxMode === 'exclusive' ? amount * rate : amount - amount / (1 + rate);
    }
    gst = Math.round(gst);
  }
  const total = net + shipping + codFee + (r.taxMode === 'exclusive' ? gst : 0);
  return { subtotal, discount, shipping, codFee, gst, total, taxMode: r.gstEnabled ? r.taxMode : 'none' };
}

/** Percent off MRP, rounded (e.g. 26). 0 when there is no discount. */
export const percentOff = (price, mrp) => (mrp > price ? Math.round((1 - price / mrp) * 100) : 0);

/** ₹1,399 style formatting (Indian digit grouping). */
export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
