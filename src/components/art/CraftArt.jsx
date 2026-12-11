// components/art/CraftArt.jsx
// -----------------------------------------------------------------------------
// PLACEHOLDER PRODUCT ART (pure SVG, no image files).
//
// Each tile in the hero needs a product picture. Until the client sends real
// photos, these drawn illustrations stand in. They are intentionally "crafty"
// (woven stripes, ikat diamonds, kantha running-stitch, coiled cane) so the
// banner already feels like handloom, not like stock photos.
//
// TO SWAP FOR REAL PHOTOS: in Hero.jsx replace e.g. <FoldedTextiles /> with
//   <img src="/images/handloom.jpg" alt="Folded handloom sarees" className="tile__img" />
// The parent .tile__media box already crops with object-fit: cover.
// -----------------------------------------------------------------------------
import { useId } from 'react';

// React's useId() returns ids like ":r1:"; colons break url(#id) in SVG,
// so we strip them.
const useSvgId = () => useId().replace(/:/g, '');

// Small seeded random so the art looks hand-made but is identical every render.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/* =============================================================================
   1) FoldedTextiles — a stack of folded handloom fabrics (Handloom & Textiles)
   ============================================================================= */
export function FoldedTextiles() {
  const id = useSvgId();

  // One entry per folded cloth, bottom to top: pattern + horizontal nudge.
  const stack = [
    { fill: `url(#${id}-check)`, x: 0 },
    { fill: `url(#${id}-ikat)`, x: -14 },
    { fill: `url(#${id}-stripe)`, x: 10 },
    { fill: `url(#${id}-temple)`, x: -6 },
    { fill: `url(#${id}-kantha)`, x: 8 },
  ];
  const clothH = 54;   // thickness of each folded cloth
  const baseY = 470;   // y of the bottom cloth

  return (
    <svg viewBox="0 0 500 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Stack of folded handloom fabrics">
      <defs>
        {/* Gamcha-style checks: forest green and ivory */}
        <pattern id={`${id}-check`} width="28" height="28" patternUnits="userSpaceOnUse">
          <rect width="28" height="28" fill="var(--ivory)" />
          <rect width="28" height="9" fill="var(--forest)" opacity="0.85" />
          <rect width="9" height="28" fill="var(--forest)" opacity="0.6" />
        </pattern>
        {/* Ikat: indigo ground with soft ivory diamonds */}
        <pattern id={`${id}-ikat`} width="36" height="30" patternUnits="userSpaceOnUse">
          <rect width="36" height="30" fill="var(--indigo)" />
          <path d="M18 3 30 15 18 27 6 15z" fill="none" stroke="var(--ivory)" strokeWidth="3" strokeDasharray="5 3" />
          <circle cx="18" cy="15" r="2.4" fill="var(--turmeric)" />
        </pattern>
        {/* Maroon ground with thin turmeric + ivory stripes */}
        <pattern id={`${id}-stripe`} width="40" height="20" patternUnits="userSpaceOnUse">
          <rect width="40" height="20" fill="var(--maroon)" />
          <rect x="8" width="3" height="20" fill="var(--turmeric)" />
          <rect x="15" width="1.5" height="20" fill="var(--ivory)" />
          <rect x="30" width="1.5" height="20" fill="var(--ivory)" opacity="0.6" />
        </pattern>
        {/* Turmeric ground with a temple (triangle) border */}
        <pattern id={`${id}-temple`} width="22" height="54" patternUnits="userSpaceOnUse">
          <rect width="22" height="54" fill="var(--turmeric)" />
          <path d="M0 54 11 40 22 54z" fill="var(--forest)" />
          <rect y="36" width="22" height="2" fill="var(--forest)" />
        </pattern>
        {/* Kantha: sage ground with running-stitch rows */}
        <pattern id={`${id}-kantha`} width="30" height="12" patternUnits="userSpaceOnUse">
          <rect width="30" height="12" fill="#cfdcc3" />
          <path d="M0 6h30" stroke="var(--clay)" strokeWidth="1.6" strokeDasharray="6 4" />
        </pattern>
        {/* soft floor shadow */}
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0" stopColor="#1f3d2c" stopOpacity="0.28" />
          <stop offset="1" stopColor="#1f3d2c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* background + floor */}
      <rect width="500" height="600" fill="var(--sage)" />
      <rect y="520" width="500" height="80" fill="#d6dfcc" />
      <ellipse cx="250" cy="528" rx="210" ry="22" fill={`url(#${id}-shadow)`} />

      {/* the stack, drawn bottom-up */}
      {stack.map((c, i) => {
        const y = baseY - i * clothH;
        const x = 70 + c.x;
        return (
          <g key={i}>
            {/* main face of the folded cloth */}
            <rect x={x} y={y} width="360" height={clothH - 6} rx="10" fill={c.fill} />
            {/* light edge on top (light comes from above-left) */}
            <rect x={x + 6} y={y + 2} width="348" height="5" rx="2.5" fill="#fff" opacity="0.28" />
            {/* rounded fold on the right: darker curve = thickness of the fold */}
            <path d={`M${x + 344} ${y} q22 0 22 ${(clothH - 6) / 2} q0 ${(clothH - 6) / 2} -22 ${(clothH - 6) / 2}z`} fill={c.fill} />
            <path d={`M${x + 344} ${y} q22 0 22 ${(clothH - 6) / 2} q0 ${(clothH - 6) / 2} -22 ${(clothH - 6) / 2}z`} fill="#000" opacity="0.16" />
            {/* underside shadow line between cloths */}
            <rect x={x + 4} y={y + clothH - 9} width="352" height="3" rx="1.5" fill="#000" opacity="0.18" />
          </g>
        );
      })}

      {/* paper tag tied to the top cloth */}
      <g transform="translate(118 222) rotate(-8)">
        <path d="M40 -40 C 30 -10, 10 -6, 0 0" stroke="var(--ink)" strokeWidth="1.2" fill="none" />
        <rect x="-8" y="0" width="70" height="40" rx="4" fill="var(--paper)" />
        <circle cx="2" cy="20" r="3" fill="var(--sage)" />
        <rect x="14" y="13" width="38" height="3" rx="1.5" fill="var(--forest)" />
        <rect x="14" y="22" width="26" height="3" rx="1.5" fill="var(--moss)" />
      </g>
    </svg>
  );
}

/* =============================================================================
   2) CoiledBasket — top view of a sabai-grass / cane coiled basket
      (Home & Lifestyle)
   ============================================================================= */
export function CoiledBasket() {
  const id = useSvgId();
  const rings = Array.from({ length: 14 }, (_, i) => 18 + i * 10); // radii, inner to outer
  const rand = seeded(7);

  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Hand-coiled cane basket seen from above">
      <defs>
        <radialGradient id={`${id}-bowl`} cx="0.42" cy="0.38" r="0.7">
          <stop offset="0" stopColor="#e2bf86" />
          <stop offset="1" stopColor="var(--cane)" />
        </radialGradient>
      </defs>
      <rect width="400" height="400" fill="#efe8da" />
      {/* cast shadow, offset down-right (light from top-left) */}
      <circle cx="214" cy="216" r="166" fill="#1f3d2c" opacity="0.16" />
      {/* basket body */}
      <circle cx="200" cy="200" r="162" fill={`url(#${id}-bowl)`} />
      {/* coils: alternating stroke tones + a dashed "stitch" on each coil */}
      {rings.map((r, i) => (
        <g key={r}>
          <circle cx="200" cy="200" r={r} fill="none" stroke={i % 2 ? '#a77c43' : '#d5ad6e'} strokeWidth="7" />
          <circle
            cx="200"
            cy="200"
            r={r}
            fill="none"
            stroke="#7b5a2c"
            strokeWidth="2"
            strokeDasharray={`2 ${7 + Math.round(rand() * 4)}`}
            transform={`rotate(${Math.round(rand() * 90)} 200 200)`}
            opacity="0.7"
          />
        </g>
      ))}
      {/* forest-green dyed band near the rim: a classic SHG detail */}
      <circle cx="200" cy="200" r="132" fill="none" stroke="var(--forest)" strokeWidth="7" />
      <circle cx="200" cy="200" r="132" fill="none" stroke="#e9dcc0" strokeWidth="2" strokeDasharray="3 9" />
      {/* rim highlight */}
      <circle cx="200" cy="200" r="160" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="2" />
      {/* small clay cup sitting in the basket */}
      <circle cx="248" cy="168" r="34" fill="#000" opacity="0.15" />
      <circle cx="242" cy="160" r="34" fill="var(--clay)" />
      <circle cx="242" cy="160" r="25" fill="#8f4529" />
      <path d="M220 148a28 28 0 0 1 18-12" stroke="#fff" strokeOpacity="0.4" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* =============================================================================
   3) KanthaSwatch — indigo cloth with kantha running stitch (Gifts / Corporate)
   ============================================================================= */
export function KanthaSwatch() {
  const id = useSvgId();
  // Wavy stitch rows; amplitude/phase vary per row for a hand-sewn feel.
  const rand = seeded(21);
  const rows = Array.from({ length: 16 }, (_, i) => {
    const y = 20 + i * 24;
    const a = 3 + rand() * 4;
    return `M-10 ${y} C 60 ${y - a}, 120 ${y + a}, 200 ${y} S 340 ${y - a}, 420 ${y}`;
  });

  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Indigo kantha-stitched cloth">
      <defs>
        <linearGradient id={`${id}-fold`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.55" stopColor="#000" stopOpacity="0.22" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.12" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="400" height="400" fill="var(--indigo)" />
      {rows.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={i % 5 === 2 ? 'var(--turmeric)' : 'var(--ivory)'}
          strokeOpacity={i % 5 === 2 ? 0.95 : 0.7}
          strokeWidth="2"
          strokeDasharray="7 6"
        />
      ))}
      {/* stitched flower motif, the "centre" of a kantha piece */}
      <g transform="translate(200 200)">
        {Array.from({ length: 8 }, (_, i) => (
          <ellipse key={i} rx="12" ry="44" cy="-40" fill="var(--indigo)" stroke="var(--ivory)" strokeWidth="2" strokeDasharray="5 4" transform={`rotate(${i * 45})`} />
        ))}
        <circle r="16" fill="var(--clay)" />
        <circle r="16" fill="none" stroke="var(--ivory)" strokeWidth="2" strokeDasharray="4 3" />
      </g>
      {/* soft diagonal fold across the cloth */}
      <rect width="400" height="400" fill={`url(#${id}-fold)`} />
    </svg>
  );
}

/* =============================================================================
   4) LoomWeave — the moving woven strip inside the headline capsule.
      It is a wide strip of warp threads; Hero.css slides it sideways forever.
   ============================================================================= */
export function LoomWeave() {
  const colors = ['var(--forest)', 'var(--ivory)', 'var(--maroon)', 'var(--turmeric)', 'var(--moss)', 'var(--indigo)', 'var(--ivory)'];
  const rand = seeded(3);
  // Build one 400px-wide band of threads, then render it twice back-to-back so
  // the CSS animation (translateX -50%) loops without a visible seam.
  const threads = [];
  let x = 0;
  while (x < 400) {
    const w = 4 + Math.round(rand() * 14);
    threads.push({ x, w, c: colors[Math.floor(rand() * colors.length)] });
    x += w;
  }
  const band = (offset) =>
    threads.map((t, i) => <rect key={`${offset}-${i}`} x={t.x + offset} y="0" width={t.w} height="100" fill={t.c} />);

  return (
    <svg className="loom" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
      {band(0)}
      {band(400)}
      {/* weft: thin horizontal lines across the warp, giving a woven texture */}
      {Array.from({ length: 20 }, (_, i) => (
        <rect key={`w${i}`} x="0" y={i * 5} width="800" height="1.4" fill="#000" opacity="0.12" />
      ))}
    </svg>
  );
}
