// components/home/Impact/Impact.jsx
// -----------------------------------------------------------------------------
// SECTION 4: "A purchase that makes a difference." closing call to action.
//
// Pinned stage (sticky) for ~2 screens of scroll:
//   - six craft photos start scattered towards the edges and drift IN,
//     settling in a loose ring around the headline (they "gather")
//   - the giant headline is filled with a woven-pattern photo
//     (background-clip: text); the pattern slides as you scroll
//   - body copy + "Shop Prakritik now" button rise in at the end
// Reduced motion: a normal section with everything in its final place.
// -----------------------------------------------------------------------------
import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Magnetic, useNarrow } from '../../shared/motionKit.jsx';
import { IMPACT } from '../../../data/homeContent.js';
import './Impact.css';

// Start offsets (in vw / vh) for each photo; they travel to 0 (their CSS spot).
const SCATTER = [
  { x: -30, y: -40, r: -14 },
  { x: 10, y: -55, r: 10 },
  { x: 35, y: -35, r: 16 },
  { x: -35, y: 35, r: 12 },
  { x: 5, y: 55, r: -10 },
  { x: 32, y: 40, r: -16 },
];

function GatherPhoto({ photo, i, progress }) {
  const s = SCATTER[i];
  const x = useTransform(progress, [0, 0.6], [`${s.x}vw`, '0vw']);
  const y = useTransform(progress, [0, 0.6], [`${s.y}vh`, '0vh']);
  const rotate = useTransform(progress, [0, 0.6], [s.r, s.r / 4]);
  const scale = useTransform(progress, [0, 0.6], [1.3, 1]);
  return (
    <motion.div className={`gather gather--${i}`} style={{ x, y, rotate, scale }} aria-hidden="true">
      <img src={photo.src} alt="" loading="lazy" style={{ objectPosition: photo.pos }} />
    </motion.div>
  );
}

export default function Impact() {
  // Phones use the plain layout too: no tall pinned stage, so no empty screens.
  const narrow = useNarrow();
  const reduce = useReducedMotion() || narrow;
  const ref = useRef(null);
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  const titleScale = useTransform(p, [0, 0.6], [0.82, 1]);
  const copyOpacity = useTransform(p, [0.55, 0.8], [0, 1]);
  const copyY = useTransform(p, [0.55, 0.8], [40, 0]);

  return (
    <section ref={ref} className={`impact${reduce ? ' impact--static' : ''}`} aria-labelledby="impact-title">
      <div className="impact__stage">
        {IMPACT.scatter.map((photo, i) =>
          reduce ? (
            <div key={photo.src} className={`gather gather--${i}`} aria-hidden="true">
              <img src={photo.src} alt="" style={{ objectPosition: photo.pos }} />
            </div>
          ) : (
            <GatherPhoto key={photo.src} photo={photo} i={i} progress={p} />
          )
        )}

        <div className="impact__center">
          <motion.h2
            id="impact-title"
            className="impact__title"
            style={reduce ? undefined : { scale: titleScale }}
          >
            {IMPACT.title.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </motion.h2>

          <motion.div className="impact__copy" style={reduce ? undefined : { opacity: copyOpacity, y: copyY }}>
            <p>{IMPACT.body}</p>
            <p className="impact__copy-2">{IMPACT.body2}</p>
            <Magnetic>
              <Link className="btn btn--primary btn--big" to={IMPACT.cta.href}>
                <span>{IMPACT.cta.label}</span>
              </Link>
            </Magnetic>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
