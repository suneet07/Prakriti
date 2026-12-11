// server/src/catalog.js
// -----------------------------------------------------------------------------
// The server uses the SAME catalogue and money rules as the React app:
//   src/data/products.js  (products, prices, stock, personalisation)
//   src/lib/pricing.js    (delivery fee, GST, limits)
// so the browser can never set its own price: every order is re-priced here.
// -----------------------------------------------------------------------------
import { PRODUCTS } from '../../src/data/products.js';
import { MAX_QTY_PER_ITEM, totalsFor } from '../../src/lib/pricing.js';

export { totalsFor, MAX_QTY_PER_ITEM };

const BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));
export const productBySlug = (slug) => BY_SLUG.get(String(slug));

export const PERSONALIZATION_LIMITS = { names: 60, message: 200 };
