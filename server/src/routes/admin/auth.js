// server/src/routes/admin/auth.js
// -----------------------------------------------------------------------------
// Admin sign-in (SESSION based):
//   POST /api/admin/auth/login     { email, password, remember? }  -> starts a session
//   POST /api/admin/auth/logout                                     -> ends it (server side)
//   GET  /api/admin/auth/me                                         -> who is signed in + permissions
//   POST /api/admin/auth/password  { current, next }                -> change own password
//
// Brute-force protection: 5 wrong passwords lock the account for 15 minutes,
// plus a per-IP rate limit. Error messages never say whether the email exists.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Staff } from '../../models/Staff.js';
import { Role } from '../../models/Role.js';
import { logActivity } from '../../models/Activity.js';
import { requireStaff } from '../../middleware/adminSession.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { verifyPassword, hashPassword } from '../../lib/passwords.js';
import { str } from '../../lib/validate.js';

const router = Router();
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

router.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 20 }), async (req, res, next) => {
  try {
    const email = str(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const bad = () => res.status(401).json({ error: 'Wrong email or password.' });
    if (!email || !password) return bad();

    const staff = await Staff.findOne({ email }).select('+passwordHash');
    if (!staff) return bad();
    if (!staff.active) return res.status(403).json({ error: 'This admin account is blocked. Ask the store owner.' });
    if (staff.lockedUntil && staff.lockedUntil > new Date()) {
      const mins = Math.ceil((staff.lockedUntil - Date.now()) / 60000);
      return res.status(423).json({ error: `Too many wrong passwords. Try again in ${mins} minute${mins > 1 ? 's' : ''}.` });
    }

    if (!verifyPassword(password, staff.passwordHash)) {
      staff.failedLogins += 1;
      if (staff.failedLogins >= MAX_FAILS) {
        staff.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        staff.failedLogins = 0;
      }
      await staff.save();
      return bad();
    }

    // Good password. New session id on every sign-in (stops "session fixation").
    req.session.regenerate(async (err) => {
      if (err) return next(err);
      req.session.staffId = staff._id.toString();
      // "Keep me signed in" = 7 days; otherwise the default ADMIN_SESSION_HOURS.
      if (req.body?.remember) req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000;
      staff.failedLogins = 0;
      staff.lockedUntil = undefined;
      staff.lastLoginAt = new Date();
      await staff.save();
      req.staff = staff;
      await logActivity(req, 'auth.login', staff.email, `${staff.name} signed in`);
      const role = await Role.findOne({ key: staff.role });
      req.session.save(() => res.json({ staff: staff.toPublic(role) }));
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  // Destroy the server-side session, then clear the cookie.
  req.session.destroy(() => {
    res.clearCookie('prk_admin.sid', { path: '/api/admin' });
    res.json({ ok: true });
  });
});

router.get('/me', requireStaff, (req, res) => {
  res.json({ staff: req.staff.toPublic(req.role) });
});

router.post('/password', requireStaff, async (req, res, next) => {
  try {
    const current = typeof req.body?.current === 'string' ? req.body.current : '';
    const nextPw = typeof req.body?.next === 'string' ? req.body.next : '';
    const staff = await Staff.findById(req.staff._id).select('+passwordHash');
    if (!verifyPassword(current, staff.passwordHash)) return res.status(400).json({ error: 'Current password is wrong.', details: { current: 'Current password is wrong.' } });
    if (nextPw.length < 8) return res.status(400).json({ error: 'Use at least 8 characters.', details: { next: 'Use at least 8 characters.' } });
    staff.passwordHash = hashPassword(nextPw);
    await staff.save();
    await logActivity(req, 'auth.password', staff.email, `${staff.name} changed their password`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

/* Change own name / login email (Admin > Credentials > Admin login). Needs the current password. */
router.post('/profile', requireStaff, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 120) : '';
    const current = typeof req.body?.current === 'string' ? req.body.current : '';
    const staff = await Staff.findById(req.staff._id).select('+passwordHash');
    const details = {};
    if (name.length < 2) details.name = 'Enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) details.email = 'Enter a valid email.';
    else if (email !== staff.email && (await Staff.exists({ email }))) details.email = 'Another staff account uses this email.';
    if (!verifyPassword(current, staff.passwordHash)) details.current = 'Current password is wrong.';
    if (Object.keys(details).length) return res.status(400).json({ error: Object.values(details)[0], details });
    const before = staff.email;
    staff.name = name;
    staff.email = email;
    await staff.save();
    await logActivity(req, 'auth.profile', email, before !== email ? `${name} changed their login email from ${before}` : `${name} updated their profile`);
    return res.json({ staff: staff.toPublic(req.role) });
  } catch (err) {
    return next(err);
  }
});

export default router;
