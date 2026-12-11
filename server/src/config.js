// server/src/config.js
// -----------------------------------------------------------------------------
// Reads settings from server/.env (copy .env.example to .env and fill it in).
// Secrets live ONLY in .env, which is git-ignored. Never hard-code them here.
// -----------------------------------------------------------------------------
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const required = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'MONGO_URI', 'JWT_SECRET'];
const missing = required.filter((k) => !process.env[k]);

export const config = {
  port: Number(process.env.PORT) || 5000,
  isProd: process.env.NODE_ENV === 'production',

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

  missing, // names of required settings that are not set (shown at startup)
};
