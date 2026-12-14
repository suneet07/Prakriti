// server/src/controllers/auth.controller.js
// -----------------------------------------------------------------------------
// Customer authentication handlers (/api/auth/*):
//   register       POST /api/auth/register
//   login          POST /api/auth/login
//   googleAuth     POST /api/auth/google
//   me             GET  /api/auth/me
//   logout         POST /api/auth/logout
// -----------------------------------------------------------------------------
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { config } from '../config.js';
import { User } from '../models/User.js';
import { setSession, clearSession } from '../middleware/session.js';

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

export async function register(req, res) {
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
  // AUDIT FIX: login accepts "email OR mobile", so a mobile number must belong
  // to one account only. Before, a second account could register someone
  // else's number, and "log in with mobile" picked whichever came first.
  if (phone && (await User.exists({ phone }))) {
    const msg = 'This mobile number is already linked to an account. Try logging in instead.';
    return res.status(409).json({ error: msg, details: { phone: msg } });
  }
  const user = await User.create({
    name,
    email,
    ...(phone ? { phone } : {}),
    passwordHash: hashPassword(password),
    lastLoginAt: new Date(),
  });

  setSession(res, user);
  return res.status(201).json({ user: user.toPublic() });
}

export async function login(req, res) {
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
}

export async function googleAuth(req, res) {
  const code = req.body?.code;
  if (typeof code !== 'string' || !code) {
    return res.status(400).json({ error: 'Missing Google authorization code' });
  }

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

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] }).select('+passwordHash');
  if (user) {
    // AUDIT FIX (account pre-hijacking): email + password sign-up does not
    // prove the person owns that email. Someone could sign up with YOUR email
    // first, wait for you to "Continue with Google" (which links to that same
    // account), and then keep logging in with their password. When Google is
    // the first proof of ownership, that unproven password is removed; the
    // real owner can always sign in with Google.
    if (!user.emailVerified && user.passwordHash && user.googleId !== payload.sub) {
      user.passwordHash = undefined;
      console.log(`[auth] removed unverified password while linking Google for user ${user._id}`);
    }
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
}

export function me(req, res) {
  return res.json({ user: req.user.toPublic() });
}

export function logout(req, res) {
  clearSession(res);
  return res.json({ ok: true });
}
