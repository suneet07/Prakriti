// pages/Product/Product.jsx
// -----------------------------------------------------------------------------
// /product/:slug: one product.
//
//  ┌──────────────┐  Category · In stock (25 available) · SKU
//  │   photo      │  Name, ★ rating, price / MRP / you save, GST note
//  │ (hover zoom) │  Highlights, delivery estimate
//  └──────────────┘  Personalise (names + message), quantity, Add / Buy now
//  Tabs: Description · Product details · Delivery · Care · Reviews
//  Related products (same category first)
//
// Reviews: customers who are signed in can leave one; they are stored by the
// server (/api/reviews). The star average shown at the top is the store's
// existing rating until real reviews come in.
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import ProductCard from '../../components/shop/ProductCard.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useCatalog } from '../../context/CatalogContext.jsx'; // live, admin-managed catalogue
import { MAX_QTY_PER_ITEM, SHIPPING, percentOff, rupees } from '../../lib/pricing.js';
import { api } from '../../lib/api.js';
import './Product.css';

const EASE = [0.22, 1, 0.36, 1];
const TABS = ['Description', 'Product details', 'Delivery', 'Care', 'Reviews'];
const LIMITS = { names: 60, message: 200 }; // same limits the server enforces

export default function Product() {
  const { slug } = useParams();
  const { bySlug } = useCatalog();
  const product = bySlug.get(slug);
  if (!product) return <NotFound />;
  // key: reset all state when moving between products
  return <ProductView key={slug} product={product} />;
}

function ProductView({ product }) {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { addItem, openCart } = useCart();
  const [qty, setQty] = useState(1);
  const [pers, setPers] = useState({ names: '', message: '' });
  const [tab, setTab] = useState(TABS[0]);
  const [zoom, setZoom] = useState(null); // { x, y } in % while hovering the photo

  const inStock = product.stock > 0;
  const maxQty = Math.min(MAX_QTY_PER_ITEM, product.stock);
  const off = percentOff(product.price, product.originalPrice);
  const canPersonalise = product.personalization.length > 0;

  useEffect(() => { document.title = `${product.name} | Prakritik`; }, [product]);

  const { products: PRODUCTS } = useCatalog();
  const related = useMemo(() => {
    const same = PRODUCTS.filter((p) => p.category === product.category && p.slug !== product.slug);
    const others = PRODUCTS.filter((p) => p.category !== product.category && p.stock > 0);
    return [...same, ...others].slice(0, 4);
  }, [product, PRODUCTS]);

  const personalization = canPersonalise ? { names: pers.names.trim(), message: pers.message.trim() } : null;
  const onAdd = () => { addItem(product, { qty, personalization }); openCart(); };
  const onBuy = () => { addItem(product, { qty, personalization }); navigate('/checkout'); };

  const stockText = !inStock ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : `In stock (${product.stock} available)`;

  return (
    <>
      <main className="page container prod">
        <ol className="crumbs">
          <li><Link to="/">Home</Link></li>
          <li><Link to="/shop">Shop</Link></li>
          <li><Link to={`/shop?category=${product.category}`}>{product.categoryName}</Link></li>
          <li aria-current="page">{product.name}</li>
        </ol>

        <div className="prod__top">
          {/* ---------- Photo with hover zoom ---------- */}
          <motion.div
            className="prod__media"
            initial={reduce ? false : { clipPath: 'inset(0 0 100% 0 round 24px)' }}
            animate={{ clipPath: 'inset(0 0 0% 0 round 24px)' }}
            transition={{ duration: 1.1, ease: EASE }}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
            }}
            onMouseLeave={() => setZoom(null)}
          >
            <img
              src={product.img}
              alt={product.name}
              style={zoom ? { transform: 'scale(1.8)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            />
            {off > 0 && <span className="prod__off">{off}% OFF</span>}
            {product.badge && <span className={`pcard__badge pcard__badge--${product.badge.toLowerCase()}`}>{product.badge}</span>}
            <span className="prod__zoomhint" aria-hidden="true">Hover to zoom</span>
          </motion.div>

          {/* ---------- Buy box ---------- */}
          <motion.div
            className="prod__info"
            initial={reduce ? false : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
          >
            <p className="prod__meta">
              <Link to={`/shop?category=${product.category}`}>{product.categoryName}</Link>
              <span className={`prod__stock${inStock ? '' : ' is-out'}`}>● {stockText}</span>
              <span>SKU: {product.sku}</span>
            </p>
            <h1 className="prod__name">{product.name}</h1>
            <button type="button" className="prod__rating" onClick={() => setTab('Reviews')}>
              <span className="prod__stars" aria-hidden="true">★★★★★</span>
              <b>{product.rating.toFixed(1)}</b> ({product.reviewCount} reviews)
            </button>

            <p className="prod__price">
              <span>{rupees(product.price)}</span>
              {off > 0 && <s>{rupees(product.originalPrice)}</s>}
              {off > 0 && <em>Save {rupees(product.originalPrice - product.price)} ({off}% off)</em>}
            </p>
            <p className="prod__tax">Inclusive of all taxes (18% GST). Free delivery on orders above {rupees(SHIPPING.freeAbove)}.</p>

            <p className="prod__short">{product.description}</p>

            {product.features.length > 0 && (
              <ul className="prod__features">
                {product.features.map((f) => <li key={f}>{f}</li>)}
              </ul>
            )}

            {/* Personalisation (the old store offered names + message) */}
            {canPersonalise && inStock && (
              <div className="prod__pers">
                <p className="prod__pers-title">✎ Personalise your gift <small>(optional)</small></p>
                {product.personalization.includes('names') && (
                  <label className="field">
                    <span>Names <small>e.g. Aarav &amp; Meera</small></span>
                    <input className="input" maxLength={LIMITS.names} value={pers.names} onChange={(e) => setPers({ ...pers, names: e.target.value })} />
                  </label>
                )}
                {product.personalization.includes('message') && (
                  <label className="field">
                    <span>Message on the card <small>{pers.message.length}/{LIMITS.message}</small></span>
                    <textarea className="textarea" rows={3} maxLength={LIMITS.message} value={pers.message} onChange={(e) => setPers({ ...pers, message: e.target.value })} />
                  </label>
                )}
              </div>
            )}

            <div className="prod__buy">
              <div className="stepper" aria-label="Quantity">
                <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))} disabled={qty <= 1 || !inStock} aria-label="One less">−</button>
                <output>{qty}</output>
                <button type="button" onClick={() => setQty((n) => Math.min(maxQty, n + 1))} disabled={qty >= maxQty || !inStock} aria-label="One more">+</button>
              </div>
              <button type="button" className="sbtn sbtn--line" onClick={onAdd} disabled={!inStock}>Add to cart</button>
              <button type="button" className="sbtn sbtn--solid" onClick={onBuy} disabled={!inStock}>Buy now</button>
            </div>

            <ul className="prod__trust">
              <li>Artisan made</li>
              <li>UPI, cards &amp; net banking</li>
              <li>Cash on delivery</li>
              <li>Pan-India delivery</li>
              <li>Supports livelihoods</li>
            </ul>
          </motion.div>
        </div>

        {/* ---------- Tabs ---------- */}
        <section className="prod__tabs">
          <div className="prod__tablist" role="tablist">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>
                {t === 'Reviews' ? `Reviews (${product.reviewCount})` : t}
                {tab === t && <motion.span className="prod__tabline" layoutId="tabline" />}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              role="tabpanel"
              className="prod__panel prose"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3 }}
            >
              {tab === 'Description' && (
                <>
                  <h2>Thoughtfully made with purpose</h2>
                  <p>{product.description}</p>
                  <p>Every Prakritik purchase supports women-led enterprises, Self-Help Groups (SHGs), local artisans and community-based producers partnered with Sarvpriye Foundation.</p>
                </>
              )}
              {tab === 'Product details' && (
                <dl className="prod__specs">
                  <div><dt>Category</dt><dd>{product.categoryName}</dd></div>
                  <div><dt>SKU</dt><dd>{product.sku}</dd></div>
                  {product.features.length > 0 && <div><dt>In the box</dt><dd>{product.features.join(' · ')}</dd></div>}
                  <div><dt>Personalisation</dt><dd>{canPersonalise ? 'Names and a card message' : 'Not available'}</dd></div>
                  {product.tags.length > 0 && <div><dt>Tags</dt><dd>{product.tags.join(', ')}</dd></div>}
                  <div><dt>Price</dt><dd>{rupees(product.price)} incl. 18% GST</dd></div>
                </dl>
              )}
              {tab === 'Delivery' && (
                <>
                  <p>Standard delivery across India in {SHIPPING.eta}. Free on orders of {rupees(SHIPPING.freeAbove)} or more, otherwise {rupees(SHIPPING.fee)}.</p>
                  <p>Personalised items are made to order and may take 1–2 extra days. You’ll get your order number at checkout and can follow it on <Link to="/track-order">Track order</Link>.</p>
                  <p>See the full <Link to="/shipping-policy">shipping policy</Link>.</p>
                </>
              )}
              {tab === 'Care' && (
                <ul>
                  <li>Keep away from direct sunlight and moisture.</li>
                  <li>Never leave a burning candle unattended; trim the wick before each use.</li>
                  <li>Store chocolates in a cool, dry place (below 25°C).</li>
                  <li>Handmade pieces carry small natural variations: that’s part of their character.</li>
                </ul>
              )}
              {tab === 'Reviews' && <Reviews product={product} />}
            </motion.div>
          </AnimatePresence>
        </section>

        {/* ---------- Related ---------- */}
        <section className="prod__related">
          <h2 className="h-sub">You may also like</h2>
          <div className="shop__grid prod__related-grid">
            {related.map((p, i) => <ProductCard key={p.slug} product={p} index={i} />)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

/* -----------------------------------------------------------------------------
   Reviews tab: list from the server + a form for signed-in customers.
----------------------------------------------------------------------------- */
function Reviews({ product }) {
  const { user } = useAuth();
  const [list, setList] = useState(null); // null = loading
  const [form, setForm] = useState({ rating: 5, title: '', body: '' });
  const [state, setState] = useState({ busy: false, msg: '', ok: false });

  useEffect(() => {
    api(`/reviews?product=${encodeURIComponent(product.slug)}`)
      .then((d) => setList(d.reviews))
      .catch(() => setList([]));
  }, [product.slug]);

  const submit = async (e) => {
    e.preventDefault();
    setState({ busy: true, msg: '', ok: false });
    try {
      const d = await api('/reviews', { method: 'POST', body: { product: product.slug, ...form } });
      setList((l) => [d.review, ...(l ?? []).filter((r) => r.id !== d.review.id)]);
      setForm({ rating: 5, title: '', body: '' });
      setState({ busy: false, msg: 'Thank you! Your review is live.', ok: true });
    } catch (err) {
      setState({ busy: false, msg: err.message, ok: false });
    }
  };

  return (
    <div className="reviews">
      <p className="reviews__summary"><span className="prod__stars">★★★★★</span> <b>{product.rating.toFixed(1)}</b> average from {product.reviewCount} ratings</p>

      {list === null ? <p>Loading reviews…</p> : list.length === 0 ? <p>No written reviews yet. Be the first to share how it felt to give (or get) this gift.</p> : (
        <ul className="reviews__list">
          {list.map((r) => (
            <li key={r.id}>
              <p className="reviews__head"><span className="prod__stars">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span> <b>{r.title}</b></p>
              {r.body && <p>{r.body}</p>}
              <p className="reviews__by">{r.name} · {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            </li>
          ))}
        </ul>
      )}

      {user ? (
        <form className="reviews__form panel" onSubmit={submit}>
          <h3 className="h-sub">Write a review</h3>
          <div className="reviews__stars" role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= form.rating ? 'is-on' : ''} onClick={() => setForm({ ...form, rating: n })}>★</button>
            ))}
          </div>
          <label className="field"><span>Title</span><input className="input" required maxLength={80} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
          <label className="field"><span>Your review <small>(optional)</small></span><textarea className="textarea" maxLength={1000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></label>
          <button className="sbtn sbtn--solid" disabled={state.busy}>{state.busy ? 'Posting…' : 'Post review'}</button>
          {state.msg && <p className={`notice ${state.ok ? 'notice--ok' : 'notice--err'}`}>{state.msg}</p>}
        </form>
      ) : (
        <p><Link to="/login">Sign in</Link> to write a review.</p>
      )}
    </div>
  );
}

function NotFound() {
  return (
    <>
      <main className="page container empty">
        <h1 className="page-title">We couldn’t find that product</h1>
        <p>It may have sold out or moved. Have a look around the shop instead.</p>
        <Link className="sbtn sbtn--solid" to="/shop">Go to the shop</Link>
      </main>
      <Footer />
    </>
  );
}
