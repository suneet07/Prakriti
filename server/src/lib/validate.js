// server/src/lib/validate.js
// -----------------------------------------------------------------------------
// Small input helpers. Every form handler trims, length-limits and checks its
// fields with these, and answers 400 with per-field messages:
//   { error: 'Please check the highlighted fields.', details: { email: '...' } }
// -----------------------------------------------------------------------------
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^(\+91[\s-]?)?[6-9]\d{9}$/; // Indian mobile
export const PINCODE_RE = /^[1-9]\d{5}$/;

/** Trimmed string, cut to max length ('' for anything that isn't a string/number). */
export const str = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');

/** Strip spaces/dashes from a phone number. */
export const cleanPhone = (v) => str(v, 20).replace(/[\s-]/g, '');

/** Throw-free collector: v.need('name', value, 'message'), then v.fail(res). */
export function checker() {
  const details = {};
  return {
    details,
    need(field, ok, message) { if (!ok && !details[field]) details[field] = message; },
    get ok() { return Object.keys(details).length === 0; },
    fail(res) { return res.status(400).json({ error: 'Please check the highlighted fields.', details }); },
  };
}
