// context/CatalogContext.jsx
// -----------------------------------------------------------------------------
// The live product catalogue for the whole storefront.
//
// Products and categories are now managed in the ADMIN PANEL (stored in
// MongoDB). This provider:
//   1. starts with the built-in list (data/products.js), so the first paint is
//      instant and the shop still works if the API is down;
//   2. fetches GET /api/catalog once and swaps in the live data (new products,
//      price and stock changes, hidden products, renamed categories).
//
// Use it anywhere:   const { products, categories, featured, bySlug } = useCatalog();
// -----------------------------------------------------------------------------
import { createContext, useContext, useEffect, useState } from 'react';
import { PRODUCTS, CATEGORIES, FEATURED_IDS } from '../data/products.js';

/* Build the shape every component uses from a products + categories list. */
function build(products, categories, featuredIds, live) {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  // Featured = the ids marked "featured" in the admin (old numeric id or slug).
  const featured = featuredIds
    .map((id) => products.find((p) => p.id === id || p.slug === id))
    .filter(Boolean);
  return { products, categories, featured, bySlug, live };
}

const STATIC = build(PRODUCTS, CATEGORIES, FEATURED_IDS, false);
const CatalogContext = createContext(STATIC);

export function CatalogProvider({ children }) {
  const [catalog, setCatalog] = useState(STATIC);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/catalog', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        // Only switch when the answer looks complete (never show an empty shop).
        if (!cancelled && Array.isArray(d.products) && d.products.length) {
          setCatalog(build(d.products, d.categories ?? [], d.featuredIds ?? [], true));
        }
      })
      .catch(() => { /* API down: keep the built-in catalogue */ });
    return () => { cancelled = true; };
  }, []);

  return <CatalogContext.Provider value={catalog}>{children}</CatalogContext.Provider>;
}

export const useCatalog = () => useContext(CatalogContext);
