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
// On phones the filters sit in a panel that opens from a "Filters" button.
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import ProductCard from '../../components/shop/ProductCard.jsx';
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { useCatalog } from '../../context/CatalogContext.jsx'; // live, admin-managed catalogue
import './Shop.css';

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
  const [panelOpen, setPanelOpen] = useState(false); // mobile filters panel
  const searchRef = useRef(null);

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const stock = params.get('stock') ?? '';
  const pers = params.get('pers') ?? '';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';
  const sort = params.get('sort') ?? 'featured';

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
          <input className="input" type="number" inputMode="numeric" min="0" placeholder="Min" value={min} onChange={(e) => update({ min: e.target.value })} aria-label="Minimum price" />
          <span>to</span>
          <input className="input" type="number" inputMode="numeric" min="0" placeholder={`${PRICE_MAX}`} value={max} onChange={(e) => update({ max: e.target.value })} aria-label="Maximum price" />
        </div>
        <div className="sfilters__quick">
          {[[0, 999], [1000, 1999], [2000, 2999], [3000, '']].map(([a, b]) => (
            <button key={a} type="button" className="chip" onClick={() => update({ min: a || '', max: b })}>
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

        {/* Search + sort bar */}
        <div className="shop__bar">
          <label className="shop__search">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
            <input ref={searchRef} type="search" placeholder="Search gifts, candles, hampers…" value={q} onChange={(e) => update({ q: e.target.value })} aria-label="Search products" />
          </label>
          <button type="button" className="shop__filters-btn" onClick={() => setPanelOpen(true)}>
            Filters{activeCount ? ` (${activeCount})` : ''}
          </button>
          <label className="shop__sort">
            <span>Sort</span>
            <select className="select" value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? '' : e.target.value })}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>

        <div className="shop__layout">
          {/* Desktop: sticky sidebar */}
          <aside className="shop__side" aria-label="Filters">{filters}</aside>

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
                <button type="button" className="sbtn sbtn--line" onClick={() => setParams({}, { replace: true })}>Clear search and filters</button>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Mobile filters panel */}
      <AnimatePresence>
        {panelOpen && (
          <>
            <motion.div className="cdrawer__scrim" onClick={() => setPanelOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.div
              className="shop__panel"
              role="dialog"
              aria-label="Filters"
              data-lenis-prevent
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            >
              {filters}
              <button type="button" className="sbtn sbtn--solid sbtn--block" onClick={() => setPanelOpen(false)}>
                Show {results.length} products
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <Footer />
    </>
  );
}
