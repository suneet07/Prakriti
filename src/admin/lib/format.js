// admin/lib/format.js
// -----------------------------------------------------------------------------
// Number / date formatting used across the admin panel (Indian style).
// -----------------------------------------------------------------------------

/** ₹1,23,456 (no decimals unless there are paise). */
export const inr = (n) =>
  `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: Number(n) % 1 ? 2 : 0 })}`;

/** ₹1.2L / ₹3.4K for small chart labels. */
export const inrShort = (n) => {
  const v = Number(n || 0);
  if (v >= 1e7) return `₹${(v / 1e7).toFixed(1)}Cr`;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)}K`;
  return `₹${Math.round(v)}`;
};

/** 12 Dec 2026 */
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** 12 Dec 2026, 2:15 pm */
export const dateTime = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';

/** "5 min ago", "3 h ago", "2 d ago", then the date. */
export function ago(d) {
  if (!d) return '—';
  const s = (Date.now() - new Date(d).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return date(d);
}

/** Order status -> label + colour tone (used by <StatusBadge>). */
export const ORDER_STATUS = {
  awaiting_payment: { label: 'Awaiting payment', tone: 'warn' },
  placed: { label: 'New', tone: 'info' },
  confirmed: { label: 'Confirmed', tone: 'info' },
  packed: { label: 'Packed', tone: 'violet' },
  shipped: { label: 'Shipped', tone: 'violet' },
  delivered: { label: 'Delivered', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'bad' },
  returned: { label: 'Returned', tone: 'bad' },
};

export const PAYMENT_STATUS = {
  pending: { label: 'Pending', tone: 'warn' },
  paid: { label: 'Paid', tone: 'ok' },
  failed: { label: 'Failed', tone: 'bad' },
  refunded: { label: 'Refunded', tone: 'muted' },
  partially_refunded: { label: 'Part refunded', tone: 'muted' },
};

/** "Meera Sharma" -> "MS" (avatar initials). */
export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
