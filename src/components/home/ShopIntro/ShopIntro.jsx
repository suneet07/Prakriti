// components/home/ShopIntro/ShopIntro.jsx
// -----------------------------------------------------------------------------
// SECTION 1a: "Shop our products" opener + the six categories.
//
//  ┌──────────────────────────────────────────────────────────┐
//  │ 01 — Shop our products                       (o) floating │
//  │ Discover products made with creativity,      [ ] photos   │
//  │ skill and purpose.   <- words fill in as you scroll       │
//  ├──────────────────────────────────────────────────────────┤
//  │ 01  Handloom & Textiles          Stoles, sarees...    (→) │  hover a row:
//  │ 02  Handmade & Handcrafted       Cane, clay...        (→) │  a photo of that
//  │ ...                                                      │  category follows
//  └──────────────────────────────────────────────────────────┘  the cursor
//
// Animations:
//   - statement: ScrubWords (faint -> ink, tied to scroll position)
//   - floating photos: 3 depths of parallax + slow rotation
//   - category rows: divider lines draw left -> right, rows rise in
//   - hover preview: spring-follows the cursor, photos cross-fade + zoom
//     (desktop only; on touch screens each row shows a small inline photo)
// -----------------------------------------------------------------------------
import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from 'motion/react';
import { Link } from 'react-router-dom';
import { SectionLabel, ScrubWords, EASE, useNarrow } from '../../shared/motionKit.jsx';
import { SHOP, tilesFor } from '../../../data/homeContent.js';
import { useCatalog } from '../../../context/CatalogContext.jsx'; // live categories
import './ShopIntro.css';

/* One floating photo; `depth` = how far it travels while the section scrolls. */
function Floater({ photo, className, depth, spin, progress, reduce }) {
  const y = useTransform(progress, [0, 1], [depth, -depth]);
  const rotate = useTransform(progress, [0, 1], [-spin, spin]);
  return (
    <motion.div className={`shop-float ${className}`} style={reduce ? undefined : { y, rotate }} aria-hidden="true">
      <img src={photo.src} alt="" loading="lazy" style={{ objectPosition: photo.pos }} />
    </motion.div>
  );
}

export default function ShopIntro() {
  const { categories, products } = useCatalog();
  const CATEGORY_TILES = tilesFor(categories, products);
  const reduce = useReducedMotion();
  const narrow = useNarrow();
  const k = narrow ? 0.3 : 1; // phones: smaller float distance so photos never cover the text
  const introRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: introRef, offset: ['start end', 'end start'] });

  /* ---- Cursor-following preview for the category list ---- */
  const listRef = useRef(null);
  const [active, setActive] = useState(-1); // which row is hovered (-1 = none)
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const px = useSpring(mx, { stiffness: 160, damping: 22, mass: 0.6 });
  const py = useSpring(my, { stiffness: 160, damping: 22, mass: 0.6 });
  // Tilt the preview a little in the direction it is moving.
  const vx = useVelocity(px);
  const tilt = useSpring(useTransform(vx, [-2000, 2000], [-12, 12]), { stiffness: 120, damping: 20 });

  const onMove = (e) => {
    const r = listRef.current.getBoundingClientRect();
    mx.set(e.clientX - r.left);
    my.set(e.clientY - r.top);
  };

  return (
    <section id="shop" className="section shop" aria-labelledby="shop-title">
      <div className="container">
        {/* ================= Opener ================= */}
        <div className="shop__intro" ref={introRef}>
          <SectionLabel n="01">{SHOP.label}</SectionLabel>
          <h2 id="shop-title" className="h-display shop__statement">
            <ScrubWords as="span" text={SHOP.statement} />
          </h2>

          {/* Floating craft photos at three different scroll speeds */}
          <Floater photo={SHOP.floaters[0]} className="shop-float--a" depth={90 * k} spin={6} progress={scrollYProgress} reduce={reduce} />
          <Floater photo={SHOP.floaters[1]} className="shop-float--b" depth={170 * k} spin={-10} progress={scrollYProgress} reduce={reduce} />
          <Floater photo={SHOP.floaters[2]} className="shop-float--c" depth={60 * k} spin={4} progress={scrollYProgress} reduce={reduce} />
        </div>

        {/* ================= Category index ================= */}
        <div
          className="cats"
          ref={listRef}
          onMouseMove={onMove}
          onMouseLeave={() => setActive(-1)}
        >
          <ul className="cats__list">
            {CATEGORY_TILES.map((c, i) => (
              <motion.li
                key={c.slug}
                className={`cat-row${active === i ? ' is-active' : ''}${active !== -1 && active !== i ? ' is-dim' : ''}`}
                onMouseEnter={() => setActive(i)}
                initial={reduce ? false : { opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -8% 0px' }}
                transition={{ duration: 0.9, ease: EASE, delay: i * 0.06 }}
              >
                {/* Divider line that draws itself in */}
                <motion.span
                  className="cat-row__line"
                  aria-hidden="true"
                  initial={reduce ? false : { scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.2, ease: EASE, delay: 0.1 + i * 0.06 }}
                />
                {/* Each row opens the shop filtered to that category. */}
                <Link className="cat-row__link" to={`/shop?category=${c.slug}`} data-cat={c.slug}>
                  <span className="cat-row__n">{String(i + 1).padStart(2, '0')}</span>
                  {/* Inline thumbnail: only shown on touch screens / narrow widths */}
                  <img className="cat-row__thumb" src={c.img} alt="" loading="lazy" style={{ objectPosition: c.pos }} />
                  <span className="cat-row__name">{c.name}</span>
                  <span className="cat-row__note">{c.note}</span>
                </Link>
              </motion.li>
            ))}
          </ul>

          {/* Floating preview (desktop pointer only, hidden for touch in CSS) */}
          {!reduce && (
            <motion.div
              className="cats__preview"
              aria-hidden="true"
              style={{ x: px, y: py, rotate: tilt }}
              animate={{ opacity: active === -1 ? 0 : 1, scale: active === -1 ? 0.6 : 1 }}
              transition={{ duration: 0.45, ease: EASE }}
            >
              {CATEGORY_TILES.map((c, i) => (
                <motion.img
                  key={c.slug}
                  src={c.img}
                  alt=""
                  loading="lazy"
                  style={{ objectPosition: c.pos }}
                  animate={{ opacity: active === i ? 1 : 0, scale: active === i ? 1 : 1.25 }}
                  transition={{ duration: 0.6, ease: EASE }}
                />
              ))}
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
}
