// context/CartContext.jsx
// -----------------------------------------------------------------------------
// The shopping cart.
//  - Lines are stored as { key, slug, qty, personalization } and joined with
//    the catalogue (data/products.js) on read, so prices are always current.
//  - Saved in localStorage ("prk_cart"), so the cart survives reloads.
//  - Also owns the slide-out cart drawer's open/closed state.
//
// The server re-prices every order from the same catalogue at checkout, so
// nothing a visitor edits in localStorage can change what they pay.
// -----------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { PRODUCTS } from '../data/products.js';
import { MAX_QTY_PER_ITEM, totalsFor } from '../lib/pricing.js';

const STORAGE_KEY = 'prk_cart';
const BY_SLUG = new Map(PRODUCTS.map((p) => [p.slug, p]));

const CartContext = createContext(null);

// Same product + same personalisation = same line (quantities add up).
const lineKey = (slug, personalization) =>
  `${slug}::${personalization ? `${personalization.names ?? ''}|${personalization.message ?? ''}` : ''}`;

function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    // Drop lines whose product no longer exists in the catalogue.
    return Array.isArray(raw) ? raw.filter((l) => BY_SLUG.has(l.slug) && l.qty > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null); // for the "Added" flash in the drawer

  // Persist on every change.
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(items)); } catch { /* private mode: ignore */ }
  }, [items]);

  /** Add a product. opts: { qty = 1, personalization = null, open = true } */
  const addItem = useCallback((product, { qty = 1, personalization = null, open = false } = {}) => {
    const clean = personalization && (personalization.names || personalization.message) ? personalization : null;
    const key = lineKey(product.slug, clean);
    setItems((prev) => {
      const found = prev.find((l) => l.key === key);
      const cap = Math.min(MAX_QTY_PER_ITEM, product.stock);
      if (found) return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(cap, l.qty + qty) } : l));
      return [...prev, { key, slug: product.slug, qty: Math.min(cap, qty), personalization: clean }];
    });
    setLastAdded(key);
    if (open) setDrawerOpen(true);
  }, []);

  const setQty = useCallback((key, qty) => {
    setItems((prev) =>
      prev
        .map((l) => {
          if (l.key !== key) return l;
          const cap = Math.min(MAX_QTY_PER_ITEM, BY_SLUG.get(l.slug)?.stock ?? 0);
          return { ...l, qty: Math.max(0, Math.min(cap, qty)) };
        })
        .filter((l) => l.qty > 0)
    );
  }, []);

  const removeItem = useCallback((key) => setItems((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    // Join each line with its product for display.
    const lines = items
      .map((l) => ({ ...l, product: BY_SLUG.get(l.slug) }))
      .filter((l) => l.product)
      .map((l) => ({ ...l, price: l.product.price, lineTotal: l.product.price * l.qty }));
    return {
      items,
      lines,
      count: items.reduce((n, l) => n + l.qty, 0),
      totals: totalsFor(lines),
      addItem,
      setQty,
      removeItem,
      clear,
      lastAdded,
      drawerOpen,
      openCart: () => setDrawerOpen(true),
      closeCart: () => setDrawerOpen(false),
    };
  }, [items, addItem, setQty, removeItem, clear, lastAdded, drawerOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

/** Look up a catalogue product by slug (undefined when unknown). */
export const productBySlug = (slug) => BY_SLUG.get(slug);
