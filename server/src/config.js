// server/src/config.js
// -----------------------------------------------------------------------------
// Reads settings from server/.env (copy .env.example to .env and fill it in).
// Secrets live ONLY in .env, which is git-ignored. Never hard-code them here.
// -----------------------------------------------------------------------------
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ quiet: true });

const required = ['MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);

// AUDIT FIX: in production, refuse to start with the example / short secrets.
// JWT_SECRET signs customer login cookies; if it is still
// "change-me-to-a-long-random-string" from .env.example, anyone who has seen
// that file can forge a login as ANY customer. Same for SESSION_SECRET.
const isProd = process.env.NODE_ENV === 'production';
const weak = (v) => !v || v.length < 32 || /change-me/i.test(v);
const weakSecrets = isProd
  ? ['JWT_SECRET', 'SESSION_SECRET'].filter((k) => (k === 'SESSION_SECRET' ? process.env[k] !== undefined && weak(process.env[k]) : weak(process.env[k])))
  : [];

export const config = {
  port: Number(process.env.PORT) || 5000,
  isProd,

  // Google OAuth client (Google Cloud Console > APIs & Services > Credentials).
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,

  // MongoDB connection string (local or MongoDB Atlas).
  mongoUri: process.env.MONGO_URI,

  // Signs the session cookie. Use a long random string (see .env.example).
  jwtSecret: process.env.JWT_SECRET,
  sessionDays: Number(process.env.SESSION_DAYS) || 7,

  // Razorpay (optional). Use TEST keys (rzp_test_...) while developing.
  // Without them, checkout offers Cash on Delivery only.
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  // Webhook secret (Razorpay Dashboard > Webhooks). Optional: lets Razorpay
  // tell us about payments/refunds even if the customer closes the browser.
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  // ---- Admin panel ----
  // Signs the admin session id cookie (express-session). Falls back to a value
  // derived from JWT_SECRET so old .env files keep working, but set your own.
  sessionSecret: process.env.SESSION_SECRET || `${process.env.JWT_SECRET || ''}:admin-session`,
  adminSessionHours: Number(process.env.ADMIN_SESSION_HOURS) || 8,
  // First Super Admin, created on startup ONLY when there are no staff accounts
  // yet. Change the password from the panel after the first sign-in.
  adminSeedEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminSeedPassword: process.env.ADMIN_PASSWORD || '',
  adminSeedName: process.env.ADMIN_NAME || 'Store Owner',

  // ---- Shiprocket (shipping) ----
  // API user from Shiprocket > Settings > API > Configure. Empty = mock mode
  // (fake couriers/AWBs so the admin flow can be tested without an account).
  shiprocketEmail: process.env.SHIPROCKET_EMAIL || '',
  shiprocketPassword: process.env.SHIPROCKET_PASSWORD || '',
  shiprocketMock: process.env.SHIPROCKET_MOCK === 'true',
  // Pickup address NAME exactly as saved in Shiprocket > Settings > Pickup Addresses.
  shiprocketPickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
  // Any long random string; paste the same value as the webhook token in Shiprocket.
  shiprocketWebhookToken: process.env.SHIPROCKET_WEBHOOK_TOKEN || '',
  shiprocketPickupPincode: process.env.SHIPROCKET_PICKUP_PINCODE || '110001',

  missing, // names of required settings that are not set (shown at startup)
  weakSecrets, // production only: secrets still at the example value / too short
};

// Where uploaded product photos are saved (served at /uploads). Default:
// server/uploads. In Docker this folder is a volume so photos survive rebuilds.
export const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
