// pages/Shop/Shop.jsx
// -----------------------------------------------------------------------------
// /shop: the whole catalogue with search, filters and sorting.
//
// Filters (all kept in the URL, so a filtered view can be shared or bookmarked,
// e.g. /shop?category=candles&sort=price-asc):
//   q         search text (name, description, tags)
//   category  one category slug
//   stock     'in' = in stock only
//   pers      '1' = personalisable only
//   min / max price range in ₹
//   sort      featured | newest | price-asc | price-desc | rating
//
// Client review 2026-12-14 changes:
//   - Filters are hidden behind a "Filters" button with a filter icon on EVERY
//     screen size (like the Myntra / Ajio apps). Tapping it slides in a panel:
//     from the left on desktop, from the bottom on phones. The product grid
//     gets the full width (4 columns on desktop).
//   - Search is debounced (300 ms) so results don't flash while typing.
//   - Search bar is narrower; Sort uses the site's own dropdown (Select).
//   - Price inputs: digits only, proper spacing between boxes and chips.
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import { useDebounce } from '../../hooks/useDebounce.js';
import Select from '../../components/shared/Select.jsx';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import ProductCard from '../../components/shop/ProductCard.jsx';
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { useCatalog } from '../../context/CatalogContext.jsx'; // live, admin-managed catalogue
import './Shop.css';

/* Phones get a bottom sheet, larger screens a side drawer. */
const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Most reviewed' },
];

export default function Shop() {
  // Products + categories come from the admin panel (see CatalogContext).
  const { products: PRODUCTS, categories: CATEGORIES, featured } = useCatalog();
  const PRICE_MAX = Math.max(0, ...PRODUCTS.map((p) => p.price));
  // Featured order: featured items first (admin "Featured" switch), then newest first.
  const featuredRank = (p) => {
    const i = featured.indexOf(p);
    return i === -1 ? 100 + (1e13 - new Date(p.createdAt).getTime()) / 1e10 : i;
  };
  const [params, setParams] = useSearchParams();
  const [panelOpen, setPanelOpen] = useState(false); // filters panel (all screen sizes)
  const searchRef = useRef(null);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const stock = params.get('stock') ?? '';
  const pers = params.get('pers') ?? '';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';
  const sort = params.get('sort') ?? 'featured';

  // Search box text updates instantly; the URL (and so the results) only
  // follows once typing pauses for 300 ms.
  const [text, setText] = useState(q);
  const debouncedText = useDebounce(text, 300);
  useEffect(() => { if (debouncedText !== q) update({ q: debouncedText }); }, [debouncedText]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (q !== debouncedText) setText(q); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  // Price boxes: same idea, so the grid doesn't re-sort on every digit.
  const [minText, setMinText] = useState(min);
  const [maxText, setMaxText] = useState(max);
  const dMin = useDebounce(minText, 400);
  const dMax = useDebounce(maxText, 400);
  useEffect(() => { if (dMin !== min || dMax !== max) update({ min: dMin, max: dMax }); }, [dMin, dMax]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setMinText(min); setMaxText(max); }, [min, max]);
  const digitsOnly = (v) => v.replace(/\D/g, '').slice(0, 6);

  // Close the filter panel with Escape.
  useEffect(() => {
    if (!panelOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setPanelOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panelOpen]);

  // The navbar search button opens /shop?focus=search.
  useEffect(() => {
    if (params.get('focus') === 'search') {
      searchRef.current?.focus();
      update({ focus: '' });
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** Change one or more URL params ('' removes it). Replaces history so Back leaves the shop. */
  function update(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === '' || v == null ? next.delete(k) : next.set(k, v)));
    setParams(next, { replace: true });
  }

  const results = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const lo = Number(min) || 0;
    const hi = Number(max) || Infinity;
    const list = PRODUCTS.filter((p) => {
      if (category && p.category !== category) return false;
      if (stock === 'in' && p.stock <= 0) return false;
      if (pers === '1' && !p.personalization.length) return false;
      if (p.price < lo || p.price > hi) return false;
      if (words.length) {
        const hay = `${p.name} ${p.shortDescription} ${p.categoryName} ${p.tags.join(' ')}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const by = {
      featured: (a, b) => featuredRank(a) - featuredRank(b),
      newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      'price-asc': (a, b) => a.price - b.price,
      'price-desc': (a, b) => b.price - a.price,
      rating: (a, b) => b.reviewCount - a.reviewCount,
    };
    return [...list].sort(by[sort] ?? by.featured);
  }, [q, category, stock, pers, min, max, sort, PRODUCTS, featured]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeCount = [category, stock, pers, min, max].filter(Boolean).length;
  const catName = CATEGORIES.find((c) => c.slug === category)?.name;

  const filters = (
    <div className="sfilters">
      <fieldset>
        <legend>Category</legend>
        <button type="button" className={`sfilters__cat${!category ? ' is-on' : ''}`} onClick={() => update({ category: '' })}>
          All products <span>{PRODUCTS.length}</span>
        </button>
        {CATEGORIES.map((c) => (
          <button key={c.slug} type="button" className={`sfilters__cat${category === c.slug ? ' is-on' : ''}`} onClick={() => update({ category: c.slug })}>
            {c.name} <span>{c.count}</span>
          </button>
        ))}
      </fieldset>

      <fieldset>
        <legend>Price (₹)</legend>
        <div className="sfilters__price">
          {/* Text boxes with a numeric keypad: no spinner arrows, digits only. */}
          <label className="sfilters__pbox"><span>₹</span><input type="text" inputMode="numeric" placeholder="Min" value={minText} onChange={(e) => setMinText(digitsOnly(e.target.value))} aria-label="Minimum price" /></label>
          <span className="sfilters__to">to</span>
          <label className="sfilters__pbox"><span>₹</span><input type="text" inputMode="numeric" placeholder={`${PRICE_MAX}`} value={maxText} onChange={(e) => setMaxText(digitsOnly(e.target.value))} aria-label="Maximum price" /></label>
        </div>
        <div className="sfilters__quick">
          {[[0, 999], [1000, 1999], [2000, 2999], [3000, '']].map(([a, b]) => (
            <button key={a} type="button" className={`chip${String(a || '') === min && String(b) === max ? ' is-on' : ''}`} onClick={() => update({ min: a ? String(a) : '', max: b === '' ? '' : String(b) })}>
              {b ? `₹${a}–${b}` : `₹${a}+`}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Show</legend>
        <label className="check"><input type="checkbox" checked={stock === 'in'} onChange={(e) => update({ stock: e.target.checked ? 'in' : '' })} /> In stock only</label>
        <label className="check"><input type="checkbox" checked={pers === '1'} onChange={(e) => update({ pers: e.target.checked ? '1' : '' })} /> Personalisable</label>
      </fieldset>

      {activeCount > 0 && (
        <button type="button" className="sfilters__clear" onClick={() => update({ category: '', stock: '', pers: '', min: '', max: '' })}>
          Clear filters
        </button>
      )}
    </div>
  );

  return (
    <>
      <main className="page shop container">
        <header className="page-head shop__head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Shop</li></ol>
          <MaskWords as="h1" className="page-title" text={catName ?? 'Shop our products'} />
          <p className="page-lede">Products made with creativity, skill and purpose, from women-led enterprises, self-help groups and artisans.</p>
        </header>

        {/* Toolbar: [Filters] [search] ............ [Sort ▾] */}
        <div className="shop__bar">
          <button type="button" className={`shop__filters-btn${activeCount ? ' has-active' : ''}`} onClick={() => setPanelOpen(true)} aria-haspopup="dialog" aria-expanded={panelOpen}>
            {/* filter (sliders) icon */}
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.7" /><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>
            <span>Filters</span>
            {activeCount > 0 && <b className="shop__filters-count">{activeCount}</b>}
          </button>
          <label className="shop__search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input ref={searchRef} type="search" placeholder="Search gifts, candles, hampers…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Search products" />
          </label>
          <div className="shop__sort">
            <span className="shop__sort-label">Sort by</span>
            <Select
              className="xsel--pill"
              label="Sort products"
              value={sort}
              options={SORTS}
              onChange={(v) => update({ sort: v === 'featured' ? '' : v })}
            />
          </div>
        </div>

        {/* Active filters as removable chips, so it's clear what is applied
            while the panel is closed. */}
        {activeCount > 0 && (
          <div className="shop__active" aria-label="Active filters">
            {catName && <button type="button" className="chip chip--x" onClick={() => update({ category: '' })}>{catName} <span aria-hidden="true">×</span></button>}
            {(min || max) && <button type="button" className="chip chip--x" onClick={() => update({ min: '', max: '' })}>₹{min || 0} – {max ? `₹${max}` : 'any'} <span aria-hidden="true">×</span></button>}
            {stock === 'in' && <button type="button" className="chip chip--x" onClick={() => update({ stock: '' })}>In stock <span aria-hidden="true">×</span></button>}
            {pers === '1' && <button type="button" className="chip chip--x" onClick={() => update({ pers: '' })}>Personalisable <span aria-hidden="true">×</span></button>}
            <button type="button" className="shop__active-clear" onClick={() => update({ category: '', stock: '', pers: '', min: '', max: '' })}>Clear all</button>
          </div>
        )}

        {/* Full-width results (the old sticky sidebar now lives in the panel). */}
        <div className="shop__layout">
          <section aria-live="polite">
            <p className="shop__count">Showing <b>{results.length}</b> {results.length === 1 ? 'product' : 'products'}</p>
            {results.length ? (
              <div className="shop__grid">
                {results.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
              </div>
            ) : (
              <div className="empty">
                <h2 className="h-sub">Nothing matches that</h2>
                <p>Try a different word, or clear the filters to see everything.</p>
                <button type="button" className="sbtn sbtn--line" onClick={() => { setText(''); setParams({}, { replace: true }); }}>Clear search and filters</button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Filters panel: slides in from the left on desktop, up from the
          bottom on phones (see .shop__panel in Shop.css). Only appears after
          the Filters button is pressed. */}
      <AnimatePresence>
        {panelOpen && (
          <>
            <motion.div className="cdrawer__scrim" onClick={() => setPanelOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div
              className="shop__panel"
              role="dialog"
              aria-modal="true"
              aria-label="Filters"
              data-lenis-prevent
              initial={{ opacity: 0, x: isPhone() ? 0 : '-100%', y: isPhone() ? '100%' : 0 }}
              animate={{ opacity: 1, x: 0, y: 0 }}
              exit={{ opacity: 0, x: isPhone() ? 0 : '-100%', y: isPhone() ? '100%' : 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="shop__panel-head">
                <h2>Filters</h2>
                <button type="button" className="shop__panel-close" onClick={() => setPanelOpen(false)} aria-label="Close filters">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
                </button>
              </div>
              <div className="shop__panel-body">{filters}</div>
              <div className="shop__panel-foot">
                <button type="button" className="sbtn sbtn--solid sbtn--block" onClick={() => setPanelOpen(false)}>
                  Show {results.length} {results.length === 1 ? 'product' : 'products'}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <Footer />
    </>
  );
}
