// server/src/lib/passwords.js
// -----------------------------------------------------------------------------
// Password hashing with Node's built-in scrypt (no extra package).
// Stored format: "<salt hex>:<hash hex>". A random salt per password means two
// people with the same password still get different hashes.
// -----------------------------------------------------------------------------
import crypto from 'node:crypto';

/** Hash a plain password for storing in the database. */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

/** Check a plain password against a stored hash (constant-time compare). */
export function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, keyHex] = stored.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}
