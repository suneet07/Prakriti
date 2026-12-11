// components/Marquee/Marquee.jsx
// -----------------------------------------------------------------------------
// Forest-green strip with the six categories scrolling sideways forever.
//
// How it moves:
//  - A motion value `x` is pushed left every frame (useAnimationFrame).
//  - Scroll velocity from Lenis is ADDED to the speed, so a fast scroll makes
//    the strip rush, and scrolling up reverses it. It eases back afterwards.
//  - The list is rendered twice; when x passes one list-width we wrap it,
//    which makes the loop seamless.
// It always moves (the client wants a moving band). With the OS
// "reduce motion" setting on, it drifts slowly and ignores scroll boosts.
// -----------------------------------------------------------------------------
import { useCallback, useRef } from 'react';
import { motion, useAnimationFrame, useMotionValue, useReducedMotion } from 'motion/react';
import { useLenisScroll } from '../../hooks/useLenis.jsx';
import './Marquee.css';

const BASE_SPEED = 70; // px per second when the page is not scrolling

// Round photo separators between the category names (files in /public/images).
const THUMBS = [
  '/images/loom-threads.jpg',
  '/images/pottery-painter.jpg',
  '/images/baskets-wall.jpg',
  '/images/textile-fold.jpg',
  '/images/ikat-weaving.jpg',
  '/images/weaver-loom.jpg',
];

export default function Marquee({ items }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const trackRef = useRef(null);  // the first copy of the list (to measure width)
  const boost = useRef(0);        // extra speed from scrolling
  const dir = useRef(1);          // 1 = moving left, -1 = moving right

  // Read Lenis velocity on every scroll tick.
  const onScroll = useCallback(({ velocity }) => {
    boost.current = velocity * 14;          // tune: how much scroll speeds it up
    if (velocity < -0.5) dir.current = -1;  // scrolling up -> reverse
    if (velocity > 0.5) dir.current = 1;
  }, []);
  useLenisScroll(onScroll);

  useAnimationFrame((_, delta) => {
    if (!trackRef.current) return;
    const width = trackRef.current.offsetWidth;
    const speed = reduce ? BASE_SPEED * 0.5 : BASE_SPEED * dir.current + boost.current;
    boost.current *= 0.92; // decay the boost so it settles back to base speed

    let next = x.get() - (speed * delta) / 1000;
    // wrap into the range (-width, 0] for a seamless loop
    if (next <= -width) next += width;
    if (next > 0) next -= width;
    x.set(next);
  });

  // One copy of the list: category name + a small round craft photo as the
  // separator (cycles through THUMBS). Swap these for real product shots later.
  const List = ({ hidden }) => (
    <ul className="marquee__list" aria-hidden={hidden || undefined} ref={hidden ? undefined : trackRef}>
      {items.map((name, i) => (
        <li key={name}>
          <span>{name}</span>
          <img className="marquee__thumb" src={THUMBS[i % THUMBS.length]} alt="" loading="lazy" />
        </li>
      ))}
    </ul>
  );

  return (
    <section className="marquee" aria-label="Product categories">
      <motion.div className="marquee__track" style={{ x }}>
        <List />
        <List hidden />
        <List hidden />
      </motion.div>
    </section>
  );
}
