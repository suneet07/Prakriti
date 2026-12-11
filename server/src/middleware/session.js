// server/src/middleware/session.js
// -----------------------------------------------------------------------------
// Sessions = a signed JWT stored in an httpOnly cookie.
//  - httpOnly: page JavaScript can't read it (protects against XSS stealing it)
//  - sameSite 'lax': not sent on cross-site POSTs (basic CSRF protection)
//  - secure in production: only sent over HTTPS
// The token holds only the user id; everything else is read from MongoDB.
// -----------------------------------------------------------------------------
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/User.js';

export const COOKIE_NAME = 'prk_session';

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: config.isProd,
  path: '/',
  maxAge: config.sessionDays * 24 * 60 * 60 * 1000,
});

/* Sign the user in: put a fresh session cookie on the response. */
export function setSession(res, user) {
  const token = jwt.sign({ sub: user._id.toString() }, config.jwtSecret, {
    expiresIn: `${config.sessionDays}d`,
  });
  res.cookie(COOKIE_NAME, token, cookieOptions());
}

/* Sign out: remove the cookie. */
export function clearSession(res) {
  const { maxAge, ...opts } = cookieOptions(); // eslint-disable-line no-unused-vars
  res.clearCookie(COOKIE_NAME, opts);
}

/* Route guard: req.user is set, or the request gets 401. */
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Not signed in' });
  try {
    const { sub } = jwt.verify(token, config.jwtSecret);
    const user = await User.findById(sub);
    if (!user) {
      clearSession(res);
      return res.status(401).json({ error: 'Account not found' });
    }
    req.user = user;
    return next();
  } catch {
    clearSession(res); // expired or tampered cookie
    return res.status(401).json({ error: 'Session expired' });
  }
}

/* Soft version: sets req.user when a valid session exists, otherwise just
   carries on as a guest (used by checkout, which works signed in or not). */
export async function optionalAuth(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return next();
  try {
    const { sub } = jwt.verify(token, config.jwtSecret);
    req.user = (await User.findById(sub)) ?? undefined;
  } catch { /* bad cookie: treat as guest */ }
  return next();
}
