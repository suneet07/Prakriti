// components/Hero/RotatingBadge.jsx
// -----------------------------------------------------------------------------
// Round stamp with text running around a circle, like a craft seal.
// - Spins slowly on its own (CSS animation in Hero.css).
// - The outer wrapper also rotates with page scroll, so it speeds up as the
//   user scrolls (motion's useScroll + useTransform).
// -----------------------------------------------------------------------------
import { useId } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import './RotatingBadge.css';

export default function RotatingBadge({ reduce }) {
  const id = useId().replace(/:/g, '');
  const { scrollY } = useScroll();
  const rotate = useTransform(scrollY, [0, 1000], [0, 220]); // degrees

  return (
    <motion.div className="badge" style={reduce ? undefined : { rotate }} aria-hidden="true">
      <svg className="badge__ring" viewBox="0 0 120 120">
        {/* invisible circle the text follows */}
        <path id={`${id}-circle`} d="M60 60m-46 0a46 46 0 1 1 92 0a46 46 0 1 1-92 0" fill="none" />
        <text>
          {/* textLength = circle circumference (2 * PI * 46 ≈ 289), so the
              phrase wraps the ring exactly once with no overlap at the seam */}
          <textPath href={`#${id}-circle`} startOffset="0" textLength="286" lengthAdjust="spacing">
            Made by women-led enterprises ·
          </textPath>
        </text>
      </svg>
      {/* centre: leaf mark (doesn't spin with the ring's CSS animation) */}
      <svg className="badge__core" viewBox="0 0 40 40">
        <circle cx="20" cy="20" r="20" fill="var(--forest)" />
        <path d="M20 30c-6-1-9-6-8.5-14 5.5.6 9 5 8.5 14zM20 30c6-1 9-6 8.5-14-5.5.6-9 5-8.5 14z" fill="#dfe8d3" />
      </svg>
    </motion.div>
  );
}
