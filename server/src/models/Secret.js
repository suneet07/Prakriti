// server/src/models/Secret.js
// -----------------------------------------------------------------------------
// API keys and passwords entered in Admin > Credentials (Razorpay, Shiprocket,
// Delhivery, SMTP, Google ...). Stored ENCRYPTED (AES-256-GCM). The key comes
// from SECRETS_KEY in server/.env (or SESSION_SECRET / JWT_SECRET if unset),
// so a copy of the database alone cannot reveal them.
//
// The panel can SET or CLEAR a secret but never read it back: it only sees
// "set" and the last 4 characters.
// A value saved here wins over the same value in .env (see lib/runtimeConfig.js).
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import crypto from 'node:crypto';

const secretSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    iv: String,
    tag: String,
    data: String,
    hint: String, // last 4 characters, for "••••abcd"
    updatedBy: String,
  },
  { timestamps: true }
);
export const Secret = mongoose.model('Secret', secretSchema);

const encKey = () => crypto.createHash('sha256').update(process.env.SECRETS_KEY || process.env.SESSION_SECRET || `${process.env.JWT_SECRET || ''}:admin-session`).digest();

export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', encKey(), iv);
  const data = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}

export function decrypt(doc) {
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', encKey(), Buffer.from(doc.iv, 'base64'));
    d.setAuthTag(Buffer.from(doc.tag, 'base64'));
    return Buffer.concat([d.update(Buffer.from(doc.data, 'base64')), d.final()]).toString('utf8');
  } catch {
    return null; // encryption key changed: treat as not set
  }
}
