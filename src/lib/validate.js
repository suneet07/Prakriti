// lib/validate.js
// -----------------------------------------------------------------------------
// One set of form rules for the whole storefront (client review 2026-12-14:
// "why does the mobile number accept alphabets? check the functionality of
// all the form fields").
//
// Two kinds of helpers:
//   clean.*  run on every key press: strip characters a field can never
//            hold, so letters simply can't be typed into a phone box.
//   check.*  run on submit / blur: return an error message, or '' if fine.
//
// Example:
//   <input value={phone} onChange={(e) => setPhone(clean.phone(e.target.value))}
//          inputMode="numeric" />
//   (no maxLength on phone boxes: the browser would cut a pasted
//    "+91 98765 43210" before clean.phone could tidy it up)
//   const err = check.phone(phone);   // 'Enter a 10-digit mobile number'
//
// The server checks the same things again (never trust the browser alone).
// -----------------------------------------------------------------------------

/* ---------- clean: filter as the user types ---------- */
export const clean = {
  /** Indian mobile: digits only, max 10. A pasted "+91 98765 43210" keeps the last 10 digits. */
  phone: (v) => {
    const d = String(v ?? '').replace(/\D/g, '');
    return (d.length > 10 && d.startsWith('91') ? d.slice(-10) : d).slice(0, 10);
  },
  /** PIN code: digits only, max 6. */
  pincode: (v) => String(v ?? '').replace(/\D/g, '').slice(0, 6),
  /** Whole number (quantity): digits only, no leading zeros, max 6 digits. */
  integer: (v) => String(v ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 6),
  /** Person / city names: letters (any language), spaces, . ' - only. */
  name: (v) => String(v ?? '').replace(/[^\p{L}\s.'-]/gu, '').replace(/\s{2,}/g, ' ').slice(0, 60),
  /** Email: no spaces. */
  email: (v) => String(v ?? '').replace(/\s/g, '').slice(0, 120),
  /** 6-digit one-time code. */
  otp: (v) => String(v ?? '').replace(/\D/g, '').slice(0, 6),
};

/* ---------- check: return an error message ('' = valid) ---------- */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export const check = {
  required: (v, label = 'This field') => (String(v ?? '').trim() ? '' : `${label} is required`),
  name: (v, label = 'Name') => {
    const s = String(v ?? '').trim();
    if (!s) return `${label} is required`;
    if (s.length < 2) return `${label} looks too short`;
    if (!/^[\p{L}\s.'-]+$/u.test(s)) return `${label} can only have letters`;
    return '';
  },
  email: (v, { optional = false } = {}) => {
    const s = String(v ?? '').trim();
    if (!s) return optional ? '' : 'Email is required';
    return EMAIL_RE.test(s) ? '' : 'Enter a valid email, like name@example.com';
  },
  /** Indian mobile number: exactly 10 digits, starting 6, 7, 8 or 9. */
  phone: (v, { optional = false } = {}) => {
    const s = String(v ?? '').trim();
    if (!s) return optional ? '' : 'Mobile number is required';
    if (!/^\d+$/.test(s)) return 'Mobile number can only have digits';
    if (s.length !== 10) return 'Enter a 10-digit mobile number';
    if (!/^[6-9]/.test(s)) return 'Mobile numbers start with 6, 7, 8 or 9';
    return '';
  },
  pincode: (v) => (/^[1-9]\d{5}$/.test(String(v ?? '').trim()) ? '' : 'Enter a valid 6-digit PIN code'),
  integer: (v, { min = 1, max = 100000, label = 'Quantity', optional = false } = {}) => {
    const s = String(v ?? '').trim();
    if (!s) return optional ? '' : `${label} is required`;
    const n = Number(s);
    if (!Number.isInteger(n)) return `${label} must be a whole number`;
    if (n < min) return `${label} must be at least ${min}`;
    if (n > max) return `${label} must be ${max.toLocaleString('en-IN')} or less`;
    return '';
  },
  /** Date in the future (YYYY-MM-DD). */
  futureDate: (v, { optional = true } = {}) => {
    if (!v) return optional ? '' : 'Pick a date';
    const today = new Date().toISOString().slice(0, 10);
    return v >= today ? '' : 'Pick today or a later date';
  },
  minLength: (v, n, label = 'This field') => (String(v ?? '').trim().length >= n ? '' : `${label} needs at least ${n} characters`),
};

/** Run several checks: validate({ name: check.name(f.name), ... }) -> only the failing ones. */
export const validate = (results) => Object.fromEntries(Object.entries(results).filter(([, msg]) => msg));
