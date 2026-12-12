// server/src/lib/adminHelpers.js
// -----------------------------------------------------------------------------
// Small helpers shared by the admin API routes.
// -----------------------------------------------------------------------------

/** ?page=2&limit=20 -> { page, limit, skip } (limit capped at 100). */
export function paging(req, defLimit = 20) {
  const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(Number(req.query.limit) || defLimit)));
  return { page, limit, skip: (page - 1) * limit };
}

/** The standard list answer: { items, total, page, pages }. */
export const listResult = (items, total, { page, limit }) => ({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });

/** Escape text for use inside a RegExp (search boxes). */
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive "contains" regex from a search box ('' -> null). */
export const searchRegex = (q) => {
  const t = String(q || '').trim().slice(0, 80);
  return t ? new RegExp(escapeRegex(t), 'i') : null;
};

/** Date range from ?from=YYYY-MM-DD&to=YYYY-MM-DD or ?days=30 (default 30). */
export function dateRange(req, defDays = 30) {
  const days = Math.min(366, Math.max(1, Math.floor(Number(req.query.days) || defDays)));
  let to = req.query.to ? new Date(`${req.query.to}T23:59:59.999`) : new Date();
  let from = req.query.from ? new Date(`${req.query.from}T00:00:00`) : new Date(to.getTime() - (days - 1) * 86400e3);
  if (Number.isNaN(to.getTime())) to = new Date();
  if (Number.isNaN(from.getTime())) from = new Date(to.getTime() - (days - 1) * 86400e3);
  from.setHours(0, 0, 0, 0);
  return { from, to };
}

/** Turn rows into a CSV string (Excel-friendly: BOM + quoted cells). */
export function toCsv(header, rows) {
  const cell = (v) => {
    const s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
    // Stop "formula injection" in Excel: cells starting with = + - @ get a quote mark.
    const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

/** Send a CSV download. */
export function sendCsv(res, filename, header, rows) {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(toCsv(header, rows));
}

/** Order statuses in pipeline order, with labels for the panel. */
export const ORDER_STATUSES = {
  awaiting_payment: 'Awaiting payment',
  placed: 'New',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

/* Which status can move to which (keeps the pipeline sensible). */
export const NEXT_STATUS = {
  awaiting_payment: ['placed', 'cancelled'],
  placed: ['confirmed', 'packed', 'shipped', 'cancelled'],
  confirmed: ['packed', 'shipped', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  cancelled: [],
  returned: [],
};
