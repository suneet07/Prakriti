// server/src/routes/auth.js
// -----------------------------------------------------------------------------
// /api/auth routes
//
//   POST /api/auth/register { name, email, phone?, password } -> creates account, sets cookie
//   POST /api/auth/login    { identifier, password }          -> signs in with email/phone + password
//   POST /api/auth/google   { code }                          -> signs in with Google, sets cookie
//   GET  /api/auth/me                                         -> the signed-in user (or 401)
//   POST /api/auth/logout                                     -> clears the cookie
// -----------------------------------------------------------------------------
import crypto from 'node:crypto';
import { Router } from 'express';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { setSession, clearSession, requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';

const router = Router();

// 'postmessage' is the redirect URI Google expects for the popup code flow.
const google = new OAuth2Client(config.googleClientId, config.googleClientSecret, 'postmessage');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^(\+91[\s-]?)?[6-9]\d{9}$/;

function normalizePhone(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  return digits;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

router.post('/register', rateLimit({ windowMs: 10 * 60_000, max: 15 }), async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  const details = {};
  if (name.length < 2) details.name = 'Enter your full name.';
  if (!EMAIL_RE.test(email)) details.email = 'Enter a valid email address.';
  if (rawPhone && !MOBILE_RE.test(rawPhone.replace(/\s/g, ''))) {
    details.phone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (password.length < 8) details.password = 'Use at least 8 characters.';
  else if (password.length > 128) details.password = 'Password must be 128 characters or fewer.';

  if (Object.keys(details).length) {
    return res.status(400).json({ error: 'Please check the highlighted fields.', details });
  }

  const existing = await User.findOne({ email }).select('+passwordHash');
  if (existing) {
    const msg = existing.googleId && !existing.passwordHash
      ? 'This email is already registered with Google. Please sign in with Google.'
      : 'An account with this email already exists. Try logging in instead.';
    return res.status(409).json({ error: msg, details: { email: msg } });
  }

  const phone = rawPhone ? normalizePhone(rawPhone) : undefined;
  const user = await User.create({
    name,
    email,
    ...(phone ? { phone } : {}),
    passwordHash: hashPassword(password),
    lastLoginAt: new Date(),
  });

  setSession(res, user);
  return res.status(201).json({ user: user.toPublic() });
});

router.post('/login', rateLimit({ windowMs: 10 * 60_000, max: 20 }), async (req, res) => {
  const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!identifier || !password) {
    return res.status(400).json({ error: 'Enter your email or mobile number and password.' });
  }
  if (password.length > 128) {
    return res.status(401).json({ error: 'Incorrect email/mobile or password.' });
  }

  const query = EMAIL_RE.test(identifier)
    ? { email: identifier.toLowerCase() }
    : { phone: normalizePhone(identifier) };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Incorrect email/mobile or password.' });
  }

  user.lastLoginAt = new Date();
  await user.save();

  setSession(res, user);
  return res.json({ user: user.toPublic() });
});

router.post('/google', async (req, res) => {
  const code = req.body?.code;
  if (typeof code !== 'string' || !code) {
    return res.status(400).json({ error: 'Missing Google authorization code' });
  }

  // ---- Steps 3: code -> tokens -> verified identity ----
  let payload;
  try {
    const { tokens } = await google.getToken(code);
    const ticket = await google.verifyIdToken({
      idToken: tokens.id_token,
      audience: config.googleClientId,
    });
    payload = ticket.getPayload();
  } catch (err) {
    console.log('[auth] Google sign-in rejected:', err.message);
    return res.status(401).json({ error: 'Google sign-in failed. Please try again.' });
  }

  if (!payload?.sub || !payload.email) {
    return res.status(401).json({ error: 'Google did not share an email address' });
  }
  if (!payload.email_verified) {
    return res.status(403).json({ error: 'Please verify your Google email address first' });
  }

  // ---- Step 4: find-or-create the account (or link by verified email) ----
  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });
  if (user) {
    user.googleId = payload.sub;
    user.email = email;
    user.emailVerified = true;
    if (!user.name && payload.name) user.name = payload.name;
    if (payload.picture) user.picture = payload.picture;
    user.lastLoginAt = new Date();
    await user.save();
  } else {
    user = await User.create({
      googleId: payload.sub,
      email,
      emailVerified: true,
      name: payload.name,
      picture: payload.picture,
      lastLoginAt: new Date(),
    });
  }

  setSession(res, user);
  return res.json({ user: user.toPublic() });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

router.post('/logout', (req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

export default router;
