// components/shop/ProductCard.jsx
// -----------------------------------------------------------------------------
// One product card, used on the home page (featured), the shop page and the
// "related products" row. Takes a catalogue product from data/products.js.
//
//  photo (tilts in 3D toward the cursor, light glare follows it, zooms on hover)
//  category chip + badge (Hot / Bestseller / New / Premium) or "Out of stock"
//  name, price, MRP struck through, % off, rating, "Personalisable"
//  Add to Cart (morphs to "Added ✓") and Buy Now (adds, then goes to checkout)
//
// Photo and name link to the product page. `lag` (optional motion value) lets
// the featured grid move columns at different speeds.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { EASE } from '../shared/motionKit.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { percentOff, rupees } from '../../lib/pricing.js';
import './ProductCard.css';
import { focus } from '../../lib/focus.js'; // keep photo subjects in view when cropped

export default function ProductCard({ product, index = 0, lag, animate = true }) {
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);
  const inStock = product.stock > 0;
  const off = percentOff(product.price, product.originalPrice);
  const url = `/product/${product.slug}`;

  /* ---- 3D tilt + glare follow the cursor ---- */
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const srx = useSpring(rx, { stiffness: 150, damping: 18 });
  const sry = useSpring(ry, { stiffness: 150, damping: 18 });
  const glare = useTransform([gx, gy], ([x, y]) => `radial-gradient(circle at ${x}% ${y}%, rgb(255 255 255 / 0.35), transparent 55%)`);

  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    ry.set((px - 0.5) * 10);
    rx.set(-(py - 0.5) * 10);
    gx.set(px * 100);
    gy.set(py * 100);
  };
  const onLeave = () => { rx.set(0); ry.set(0); };

  const onAdd = () => {
    addItem(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };
  const onBuy = () => {
    addItem(product);
    navigate('/checkout');
  };

  const enter = animate && !reduce;

  return (
    // Outer wrapper carries the scroll lag; the article carries the entry
    // animation (two elements so the two "y" values don't fight).
    <motion.div className="pcard-wrap" style={reduce || !lag ? undefined : { y: lag }}>
      <motion.article
        className={`pcard${inStock ? '' : ' pcard--out'}`}
        initial={enter ? { opacity: 0, y: 60 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '0px 0px -10% 0px' }}
        transition={{ duration: 1, ease: EASE, delay: (index % 4) * 0.09 }}
      >
        {/* ---------- Photo (tilts in 3D) ---------- */}
        <motion.div className="pcard__media" onMouseMove={onMove} onMouseLeave={onLeave} style={reduce ? undefined : { rotateX: srx, rotateY: sry }}>
          <Link to={url} className="pcard__frame-link" aria-label={product.name}>
            <motion.div
              className="pcard__frame"
              initial={enter ? { clipPath: 'inset(100% 0% 0% 0%)' } : false}
              whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
              viewport={{ once: true, margin: '0px 0px -10% 0px' }}
              transition={{ duration: 1.2, ease: EASE, delay: 0.1 + (index % 4) * 0.09 }}
            >
              <img src={product.img} alt="" loading="lazy" style={focus(product.img)} />
              {!reduce && <motion.span className="pcard__glare" style={{ backgroundImage: glare }} aria-hidden="true" />}
            </motion.div>
          </Link>
          <span className="pcard__cat">{product.categoryName}</span>
          {!inStock && <span className="pcard__stock">Out of stock</span>}
          {inStock && product.badge && <span className={`pcard__badge pcard__badge--${product.badge.toLowerCase()}`}>{product.badge}</span>}
        </motion.div>

        {/* ---------- Text ---------- */}
        <div className="pcard__body">
          <h3 className="pcard__name"><Link to={url}>{product.name}</Link></h3>

          {/* Price, MRP struck through and % off (prices include GST) */}
          <p className="pcard__price">
            {rupees(product.price)}
            {off > 0 && (
              <>
                <s className="pcard__mrp">{rupees(product.originalPrice)}</s>
                <span className="pcard__off">{off}% off</span>
              </>
            )}
          </p>

          {/* Rating + personalisation */}
          <p className="pcard__meta">
            {product.rating ? (
              <span className="pcard__rating" aria-label={`Rated ${product.rating} out of 5 from ${product.reviewCount} reviews`}>
                <span aria-hidden="true">★</span> {product.rating.toFixed(1)} <span className="pcard__count">({product.reviewCount})</span>
              </span>
            ) : null}
            {product.personalization?.length > 0 && <span className="pcard__pers">Personalisable</span>}
          </p>

          {/* Add to Cart / Buy Now */}
          <div className="pcard__actions">
            <button type="button" className={`pbtn pbtn--cart${added ? ' is-added' : ''}`} onClick={onAdd} disabled={!inStock}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={added ? 'added' : 'add'}
                  initial={{ y: 14, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -14, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  {added ? 'Added ✓' : 'Add to Cart'}
                </motion.span>
              </AnimatePresence>
            </button>
            <button type="button" className="pbtn pbtn--buy" onClick={onBuy} disabled={!inStock}>
              Buy Now
            </button>
          </div>
        </div>
      </motion.article>
    </motion.div>
  );
}
