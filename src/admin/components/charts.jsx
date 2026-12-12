// admin/components/charts.jsx
// -----------------------------------------------------------------------------
// Tiny SVG charts drawn by hand (no chart library = smaller bundle).
//   <AreaChart data={[{label, value, value2?}]} format={inrShort} />
//   <Sparkline values={[...]} />
//   <Donut parts={[{label, value, color}]} />
//   <HBars rows={[{label, value, sub}]} format={inr} />
// Colours come from CSS variables, so light / dark mode just work.
// -----------------------------------------------------------------------------
import { useId, useMemo, useState } from 'react';

/* Smooth line through points (monotone-ish cubic). */
function smooth(pts) {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

/* Round the top of the axis to a nice number (1, 2, 2.5, 5 x 10^n). */
function niceMax(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function AreaChart({ data, format = String, height = 240, label = 'Revenue', label2 = 'Orders value' }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = height;
  const pad = { l: 52, r: 12, t: 14, b: 26 };
  const max = niceMax(Math.max(1000, ...data.map((d) => Math.max(d.value, d.value2 ?? 0))));
  const x = (i) => pad.l + (data.length <= 1 ? 0 : (i / (data.length - 1)) * (W - pad.l - pad.r));
  const y = (v) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const pts = data.map((d, i) => [x(i), y(d.value)]);
  const pts2 = data.some((d) => d.value2 !== undefined) ? data.map((d, i) => [x(i), y(d.value2 ?? 0)]) : null;
  const line = smooth(pts);
  const area = `${line} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => max * t);
  const every = Math.ceil(data.length / 7); // x labels: about 7

  return (
    <div className="a-chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${label} chart`}>
        <defs>
          <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--a-chart-1)" stopOpacity="0.32" />
            <stop offset="100%" stopColor="var(--a-chart-1)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="a-chart__grid" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="a-chart__tick">{format(t)}</text>
          </g>
        ))}
        {data.map((d, i) => (i % every === 0 || i === data.length - 1) && (
          <text key={d.label} x={x(i)} y={H - 6} textAnchor="middle" className="a-chart__tick">{d.short ?? d.label}</text>
        ))}
        {pts2 && <path d={smooth(pts2)} className="a-chart__line2" />}
        <path d={area} fill={`url(#g${id})`} />
        <path d={line} className="a-chart__line" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} className="a-chart__cursor" />
            <circle cx={pts[hover][0]} cy={pts[hover][1]} r="5" className="a-chart__dot" />
          </g>
        )}
        {/* invisible hover columns */}
        {data.map((d, i) => (
          <rect key={i} x={x(i) - (W / data.length) / 2} y={0} width={W / data.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </svg>
      {hover !== null && (
        <div className="a-chart__tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{data[hover].label}</b>
          <span><i className="c1" />{label}: {format(data[hover].value)}</span>
          {pts2 && <span><i className="c2" />{label2}: {format(data[hover].value2)}</span>}
          {data[hover].extra && <span>{data[hover].extra}</span>}
        </div>
      )}
    </div>
  );
}

export function Sparkline({ values, height = 36 }) {
  const W = 120;
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * W, height - 3 - (v / max) * (height - 6)]);
  return (
    <svg className="a-spark" viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <path d={smooth(pts)} />
    </svg>
  );
}

export function Donut({ parts, size = 150, center }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  const r = 58;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="a-donut">
      <svg viewBox="0 0 150 150" width={size} height={size} role="img" aria-label="Breakdown">
        <circle cx="75" cy="75" r={r} className="a-donut__bg" />
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => {
          const len = (p.value / total) * c;
          const el = <circle key={p.label} cx="75" cy="75" r={r} stroke={p.color} strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-offset} className="a-donut__seg" />;
          offset += len;
          return el;
        })}
      </svg>
      <div className="a-donut__center">{center ?? <><b>{total}</b><small>total</small></>}</div>
    </div>
  );
}

export function HBars({ rows, format = String }) {
  const max = useMemo(() => Math.max(1, ...rows.map((r) => r.value)), [rows]);
  return (
    <ul className="a-hbars">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="a-hbars__top"><span>{r.label}</span><b>{format(r.value)}</b></div>
          <div className="a-hbars__track"><span style={{ width: `${(r.value / max) * 100}%` }} /></div>
          {r.sub && <small>{r.sub}</small>}
        </li>
      ))}
    </ul>
  );
}
