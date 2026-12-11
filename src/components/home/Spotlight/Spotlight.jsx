// components/home/Spotlight/Spotlight.jsx
// -----------------------------------------------------------------------------
// SECTION 1b: the "zoom-in" moment between the categories and the products.
//
// The section is ~1.7 screens tall; inside it a ~64%-screen "stage" stays pinned
// (position: sticky) while you scroll, so scroll distance drives the animation:
//
//   scroll 0%            scroll ~55%                 scroll 100%
//   ┌──────────────┐     ┌──────────────┐            ┌──────────────┐
//   │ [] The  [] │     │              │            │              │
//   │   ┌────┐    │ --> │  photo grows │   -->      │ The Handloom │
//   │ [] └────┘ Edit│     │  to full     │            │ Edit  [CTA]  │
//   └──────────────┘     └──────────────┘            └──────────────┘
//   small framed photo,   frame opens to full screen,  copy fades in over
//   4 product photos      product photos fly outward   a dark gradient
//   around it             and fade
//
// Reduced motion: shows the final state (full photo + copy), no pinning.
// -----------------------------------------------------------------------------
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useNarrow } from '../../shared/motionKit.jsx';
import { SPOTLIGHT } from '../../../data/homeContent.js';
import './Spotlight.css';

// Where each surrounding photo sits at rest (% of stage) and where it flies to.
const AROUND_LAYOUT = [
  { cls: 'tl', fly: [-260, -180] },
  { cls: 'tr', fly: [260, -200] },
  { cls: 'bl', fly: [-240, 220] },
  { cls: 'br', fly: [280, 200] },
];

function AroundPhoto({ photo, layout, progress }) {
  const x = useTransform(progress, [0, 0.5], [0, layout.fly[0]]);
  const y = useTransform(progress, [0, 0.5], [0, layout.fly[1]]);
  const opacity = useTransform(progress, [0.25, 0.5], [1, 0]);
  const scale = useTransform(progress, [0, 0.5], [1, 0.7]);
  return (
    <motion.div className={`spot__around spot__around--${layout.cls}`} style={{ x, y, opacity, scale }} aria-hidden="true">
      <img src={photo.src} alt="" loading="lazy" style={{ objectPosition: photo.pos }} />
    </motion.div>
  );
}

export default function Spotlight() {
  const reduce = useReducedMotion();
  const narrow = useNarrow();
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  // Frame opening: inset() from a small centred window to the full screen.
  const startInset = narrow ? 'inset(26% 14% 26% 14% round 24px)' : 'inset(24% 36% 24% 36% round 28px)';
  // Ends as a rounded banner inside the page margins (not edge to edge).
  const endInset = narrow ? 'inset(0% 4% 0% 4% round 22px)' : 'inset(0% 3% 0% 3% round 28px)';
  const clipPath = useTransform(p, [0, 0.55], [startInset, endInset]);
  const imgScale = useTransform(p, [0, 0.6], [1.35, 1]);

  // Title words beside the small frame slide outward and fade.
  const leftX = useTransform(p, [0, 0.4], ['0vw', '-30vw']);
  const rightX = useTransform(p, [0, 0.4], ['0vw', '30vw']);
  const sideOpacity = useTransform(p, [0.1, 0.35], [1, 0]);

  // Final copy + dark gradient fade in at the end.
  const shade = useTransform(p, [0.5, 0.75], [0, 1]);
  const copyY = useTransform(p, [0.6, 0.85], [60, 0]);
  const copyOpacity = useTransform(p, [0.6, 0.82], [0, 1]);

  // Phones get the plain banner: the pinned zoom left screens of empty space there.
  if (reduce || narrow) {
    return (
      <section className="spot spot--static" aria-label={SPOTLIGHT.title}>
        <img className="spot__img" src={SPOTLIGHT.hero.src} alt={SPOTLIGHT.hero.alt} style={{ objectPosition: SPOTLIGHT.hero.pos }} />
        <div className="spot__shade" />
        <SpotCopy />
      </section>
    );
  }

  return (
    <section ref={ref} className="spot" aria-label={SPOTLIGHT.title}>
      <div className="spot__stage">
        {/* Words either side of the small frame */}
        <motion.p className="spot__side spot__side--l" style={{ x: leftX, opacity: sideOpacity }} aria-hidden="true">
          {SPOTLIGHT.sides[0]}
        </motion.p>
        <motion.p className="spot__side spot__side--r" style={{ x: rightX, opacity: sideOpacity }} aria-hidden="true">
          {SPOTLIGHT.sides[1]}
        </motion.p>

        {/* Product photos around the frame */}
        {SPOTLIGHT.around.map((photo, i) => (
          <AroundPhoto key={photo.src} photo={photo} layout={AROUND_LAYOUT[i]} progress={p} />
        ))}

        {/* The main photo: clipped window that opens to full screen */}
        <motion.div className="spot__frame" style={{ clipPath }}>
          <motion.img
            className="spot__img"
            src={SPOTLIGHT.hero.src}
            alt={SPOTLIGHT.hero.alt}
            style={{ objectPosition: SPOTLIGHT.hero.pos, scale: imgScale }}
          />
          <motion.div className="spot__shade" style={{ opacity: shade }} />
        </motion.div>

        <motion.div className="spot__copy-wrap" style={{ y: copyY, opacity: copyOpacity }}>
          <SpotCopy />
        </motion.div>
      </div>
    </section>
  );
}

/* Copy shown over the full-screen photo. */
function SpotCopy() {
  return (
    <div className="container spot__copy">
      <p className="spot__kicker">{SPOTLIGHT.kicker}</p>
      <h2 className="spot__title">{SPOTLIGHT.title}</h2>
      <div className="spot__row">
        <p className="spot__body">{SPOTLIGHT.body}</p>
        <Link className="btn btn--light" to={SPOTLIGHT.cta.href}>
          <span>{SPOTLIGHT.cta.label}</span>
        </Link>
      </div>
    </div>
  );
}
