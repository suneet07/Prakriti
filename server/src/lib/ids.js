// server/src/lib/ids.js
// Random, human-friendly ids (no 0/O/1/I to avoid misreading on the phone).
import crypto from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** e.g. code('PRK', 6) -> 'PRK-7K3D9Q' */
export function code(prefix, length = 6) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return `${prefix}-${out}`;
}

/** Long secret for links (?k=...). */
export const secret = () => crypto.randomBytes(18).toString('base64url');
