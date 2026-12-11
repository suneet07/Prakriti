// components/Hero/Hero.jsx
// -----------------------------------------------------------------------------
// HOME BANNER (hero) for Prakritik, version 2: "editorial collage".
//
// Layout (desktop, full page width with side padding):
//
//   Products (photo pill) with Purpose.
//                   Livelihoods with (photo pill) Dignity.
//   ┌────────────┐ ┌──────────┐┌─────────┐      ┌──────────┐
//   │ eyebrow    │ │  weaver  ││ potter  │      │  ikat    │
//   │ intro copy │ │  (tall)  ││         │ (o)  └──────────┘
//   │ CTAs       │ │          │└─────────┘          (baskets)
//   └────────────┘ └──────────┘
//   then the forest-green <Marquee /> band (rendered in App.jsx).
//
// Type: Bricolage Grotesque (variable: weight + width + optical size). It has
// even stroke weight, so nothing breaks into hairlines on Windows like the old
// Bodoni did. "with" is the same family at a light weight, in forest green.
//
// Photos live in /public/images (downloaded from Unsplash, free Unsplash
// License). REPLACE them with Prakritik's own product / artisan photos later:
// just keep the same file names, or change the paths in PHOTOS below.
//
// Animations (all switched off when the OS asks for reduced motion):
//   1. Headline words rise out of a mask, one after another.
//   2. The two photo pills inside the headline "open" sideways.
//   3. Collage photos reveal with a bottom-up clip wipe + slow zoom-out.
//   4. On scroll: headline lines drift apart, every photo moves at its own
//      speed (depth / parallax), the round badge spins faster.
// -----------------------------------------------------------------------------
import { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { HERO } from '../../data/heroContent.js';
import RotatingBadge from './RotatingBadge.jsx';
import './Hero.css';

const EASE = [0.22, 1, 0.36, 1]; // same curve as --ease-out in tokens.css

// One place to swap photos. `pos` = which part of the photo stays in frame.
const PHOTOS = {
  weaver: { src: '/images/weaver-loom.jpg', pos: '48% 30%', alt: 'A young woman weaving striped cloth on a wooden handloom' },
  potter: { src: '/images/pottery-painter.jpg', pos: '50% 35%', alt: 'An artisan hand-painting fish motifs on a clay pot' },
  ikat: { src: '/images/ikat-weaving.jpg', pos: '60% 50%', alt: 'A weaver working on black and white ikat cloth' },
  baskets: { src: '/images/baskets-wall.jpg', pos: '50% 50%', alt: 'Hand-woven round baskets' },
};

/* -----------------------------------------------------------------------------
   <Word> - one headline word inside an overflow-hidden mask.
   `delay` staggers the words so they rise one by one.
----------------------------------------------------------------------------- */
function Word({ children, delay, reduce, light = false }) {
  return (
    <span className={`word${light ? ' word--light' : ''}`}>
      <motion.span
        className="word__inner"
        initial={reduce ? false : { y: '110%' }}
        animate={{ y: '0%' }}
        transition={{ duration: 1.1, ease: EASE, delay }}
      >
        {children}
      </motion.span>
    </span>
  );
}

/* -----------------------------------------------------------------------------
   <CollagePhoto> - one framed photo in the collage.
   - `depth` sets how fast it moves on scroll (bigger = moves more = "closer").
   - `tilt` rotates it a little while scrolling, like loose prints on a table.
   - Entry: the frame wipes open from the bottom and the photo zooms out.
----------------------------------------------------------------------------- */
function CollagePhoto({ photo, className, depth, tilt = 0, delay, reduce, scrollYProgress }) {
  const y = useTransform(scrollYProgress, [0, 1], [0, -depth]);
  const rotate = useTransform(scrollYProgress, [0, 1], [0, tilt]);

  return (
    <motion.figure
      className={`shot ${className}`}
      style={reduce ? undefined : { y, rotate }}
    >
      <motion.div
        className="shot__frame"
        initial={reduce ? false : { clipPath: 'inset(100% 0% 0% 0%)' }}
        animate={{ clipPath: 'inset(0% 0% 0% 0%)' }}
        transition={{ duration: 1.3, ease: EASE, delay }}
      >
        {/* .shot__zoom handles the hover zoom (CSS); the img handles the entry zoom (motion) */}
        <div className="shot__zoom">
          <motion.img
            src={photo.src}
            alt={photo.alt}
            style={{ objectPosition: photo.pos }}
            initial={reduce ? false : { scale: 1.25 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.8, ease: EASE, delay }}
          />
        </div>
      </motion.div>
    </motion.figure>
  );
}

/* =============================================================================
   HERO
   ============================================================================= */
export default function Hero() {
  const reduce = useReducedMotion();
  const sectionRef = useRef(null);

  // Progress 0 -> 1 while the hero scrolls out of view (top of page -> hero gone).
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end start'] });

  // Headline lines drift apart as you scroll (editorial "split").
  const line1X = useTransform(scrollYProgress, [0, 1], ['0%', '-8%']);
  const line2X = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);
  // Copy column lifts slightly slower than the page for depth.
  const copyY = useTransform(scrollYProgress, [0, 1], [0, -40]);

  // Load sequence timing (seconds).
  const w = 0.08;           // gap between headline words
  const line2Start = 0.45;  // line 2 starts after line 1
  const collageStart = 0.6; // photos start revealing

  return (
    <section id="top" ref={sectionRef} className="hero" aria-labelledby="hero-title">
      <div className="container">
        {/* ================= HEADLINE ================= */}
        <h1 id="hero-title" className="hero__title">
          {/* Line 1: Products with Purpose. */}
          <motion.span className="hero__line hero__line--1" style={reduce ? undefined : { x: line1X }}>
            <Word delay={0.1} reduce={reduce}>Products</Word>
            <Word delay={0.1 + w} reduce={reduce} light>with</Word>
            <Word delay={0.1 + 2 * w} reduce={reduce}>Purpose.</Word>
          </motion.span>

          {/* Line 2 (pushed right): Livelihoods with Dignity. */}
          <motion.span className="hero__line hero__line--2" style={reduce ? undefined : { x: line2X }}>
            <Word delay={line2Start} reduce={reduce}>Livelihoods</Word>
            <Word delay={line2Start + w} reduce={reduce} light>with</Word>
            <Word delay={line2Start + 2 * w} reduce={reduce}>Dignity.</Word>
          </motion.span>
        </h1>

        {/* ================= LOWER: copy + collage ================= */}
        <div className="hero__lower">
          {/* --- Left: short intro + the two CTAs --- */}
          <motion.div
            className="hero__copy"
            style={reduce ? undefined : { y: copyY }}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.75 }}
          >
            <p className="hero__eyebrow">{HERO.initiative}</p>
            <p className="hero__intro">{HERO.intro}</p>

            <div className="hero__ctas">
              {/* Primary CTA: forest fill, darker sweep on hover */}
              <a className="btn btn--primary" href={HERO.primaryCta.href}>
                <span>{HERO.primaryCta.label}</span>
              </a>
              {/* Secondary CTA: outlined, fills ink on hover */}
              <a className="btn btn--ghost" href={HERO.secondaryCta.href}>
                <span>{HERO.secondaryCta.label}</span>
              </a>
            </div>
          </motion.div>

          {/* --- Right: overlapping photo collage --- */}
          <div className="hero__collage">
            <CollagePhoto photo={PHOTOS.weaver} className="shot--weaver" depth={60} tilt={-2} delay={collageStart} reduce={reduce} scrollYProgress={scrollYProgress} />
            <CollagePhoto photo={PHOTOS.potter} className="shot--potter" depth={160} tilt={3} delay={collageStart + 0.15} reduce={reduce} scrollYProgress={scrollYProgress} />
            <CollagePhoto photo={PHOTOS.ikat} className="shot--ikat" depth={100} tilt={-3} delay={collageStart + 0.3} reduce={reduce} scrollYProgress={scrollYProgress} />
            <CollagePhoto photo={PHOTOS.baskets} className="shot--baskets" depth={220} tilt={8} delay={collageStart + 0.45} reduce={reduce} scrollYProgress={scrollYProgress} />

            {/* Spinning "made by women-led enterprises" seal on the seam */}
            <RotatingBadge reduce={reduce} />
          </div>
        </div>
      </div>
    </section>
  );
}
