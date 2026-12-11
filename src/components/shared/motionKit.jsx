// components/shared/motionKit.jsx
// -----------------------------------------------------------------------------
// Small reusable animation pieces shared by every home-page section, so each
// effect is written once and behaves the same everywhere.
//
//   <SectionLabel n="01">Shop our products</SectionLabel>  numbered eyebrow
//   <MaskWords text="..." />     headline words rise out of masks when in view
//   <ScrubWords text="..." />    words fade from faint to full ink AS you scroll
//   <Reveal>...</Reveal>         simple fade + lift when in view
//   <WipeImage ... />            photo frame wipes open, photo zooms out, then
//                                drifts slowly on scroll (parallax)
//   <Magnetic>...</Magnetic>     child gently follows the cursor (buttons)
//
// Every piece checks useReducedMotion(): with "reduce motion" on in the OS,
// things simply appear without movement.
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import './shared.css';

export const EASE = [0.22, 1, 0.36, 1]; // same curve as --ease-out in tokens.css

/* -----------------------------------------------------------------------------
   Numbered eyebrow, e.g. "01 — Shop our products". `light` for dark sections.
----------------------------------------------------------------------------- */
export function SectionLabel({ n, children, light = false }) {
  return (
    <Reveal as="p" className={`sec-label${light ? ' sec-label--light' : ''}`}>
      <span className="sec-label__n">{n}</span>
      <span className="sec-label__bar" aria-hidden="true" />
      <span>{children}</span>
    </Reveal>
  );
}

/* -----------------------------------------------------------------------------
   <MaskWords>: each word slides up out of an overflow-hidden mask, staggered,
   the first time the line scrolls into view. `as` picks the tag (h2, p...).
----------------------------------------------------------------------------- */
export function MaskWords({ text, as: Tag = 'span', className = '', delay = 0, stagger = 0.06 }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -12% 0px' });
  const words = text.split(' ');

  return (
    <Tag ref={ref} className={`mask-words ${className}`} aria-label={text}>
      {words.map((w, i) => (
        <span className="mask-words__w" key={`${w}-${i}`} aria-hidden="true">
          <motion.span
            className="mask-words__i"
            initial={reduce ? false : { y: '115%', rotate: 4 }}
            animate={inView || reduce ? { y: '0%', rotate: 0 } : undefined}
            transition={{ duration: 1, ease: EASE, delay: delay + i * stagger }}
          >
            {w}
          </motion.span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Tag>
  );
}

/* -----------------------------------------------------------------------------
   <ScrubWords>: reading-progress text. Each word goes from 15% to 100% opacity
   as the paragraph moves up the screen, tied directly to scroll position.
----------------------------------------------------------------------------- */
function ScrubWord({ children, progress, range }) {
  const opacity = useTransform(progress, range, [0.15, 1]);
  return <motion.span style={{ opacity }}>{children}</motion.span>;
}

export function ScrubWords({ text, as: Tag = 'p', className = '' }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  // 0 when the text's top hits 85% of the viewport, 1 when it reaches 35%.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'start 0.3'] });
  const words = text.split(' ');

  if (reduce) return <Tag className={className}>{text}</Tag>;

  return (
    <Tag ref={ref} className={className}>
      {words.map((w, i) => {
        const start = i / words.length;
        return (
          <ScrubWord key={`${w}-${i}`} progress={scrollYProgress} range={[start, start + 1 / words.length]}>
            {w}{i < words.length - 1 ? ' ' : ''}
          </ScrubWord>
        );
      })}
    </Tag>
  );
}

/* -----------------------------------------------------------------------------
   <Reveal>: fade + small lift when scrolled into view (once).
----------------------------------------------------------------------------- */
export function Reveal({ as = 'div', children, className, delay = 0, y = 28, style }) {
  const reduce = useReducedMotion();
  const MotionTag = motion[as];
  return (
    <MotionTag
      className={className}
      style={style}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -10% 0px' }}
      transition={{ duration: 0.9, ease: EASE, delay }}
    >
      {children}
    </MotionTag>
  );
}

/* -----------------------------------------------------------------------------
   <WipeImage>: framed photo.
   - entry: frame wipes open from the bottom (clip-path) + photo zooms 1.3 -> 1
   - scroll: the photo inside drifts by `drift` px (inner parallax)
   - hover: slow zoom (CSS, .wipe:hover)
----------------------------------------------------------------------------- */
export function WipeImage({ src, alt = '', pos = '50% 50%', className = '', drift = 60, delay = 0, from = 'bottom' }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '0px 0px -8% 0px' });
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], [-drift / 2, drift / 2]);

  const hidden = from === 'left' ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)';

  return (
    <motion.figure
      ref={ref}
      className={`wipe ${className}`}
      initial={reduce ? false : { clipPath: hidden }}
      animate={inView || reduce ? { clipPath: 'inset(0% 0% 0% 0%)' } : undefined}
      transition={{ duration: 1.3, ease: EASE, delay }}
    >
      <motion.img
        src={src}
        alt={alt}
        loading="lazy"
        style={{ objectPosition: pos, y: reduce ? 0 : y }}
        initial={reduce ? false : { scale: 1.3 }}
        animate={inView || reduce ? { scale: 1.12 } : undefined}
        transition={{ duration: 1.8, ease: EASE, delay }}
      />
    </motion.figure>
  );
}

/* -----------------------------------------------------------------------------
   <Magnetic>: wrapper that pulls its child towards the cursor (max ~14px) and
   springs back on leave. Used on the big CTAs.
----------------------------------------------------------------------------- */
export function Magnetic({ children, strength = 0.3, className = '' }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 18 });
  const sy = useSpring(y, { stiffness: 220, damping: 18 });

  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  };
  const onLeave = () => { x.set(0); y.set(0); };

  return (
    <motion.div className={`magnetic ${className}`} style={{ x: sx, y: sy }} onMouseMove={onMove} onMouseLeave={onLeave}>
      {children}
    </motion.div>
  );
}

/* useNarrow(): true on phone-sized screens; updates on resize. Used to tone
   down big parallax distances on small screens. */
export function useNarrow(query = '(max-width: 700px)') {
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return narrow;
}

/* Shared arrow icon (same drawing as the hero buttons). */
export const Arrow = ({ className = 'arrow' }) => (
  <svg className={className} viewBox="0 0 20 20" aria-hidden="true">
    <path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* Indian rupee formatting: 1450 -> "₹1,450". */
export { rupees } from '../../lib/pricing.js'; // one formatter for the whole app
