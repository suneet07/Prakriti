// server/src/index.js
// -----------------------------------------------------------------------------
// Prakritik API server entry point (Express + MongoDB), port 5000 by default.
//
// Folder layout:
//   routes/       thin Express routers (paths + middleware -> controllers)
//   controllers/  request handlers (public + controllers/admin/)
//   services/     domain & external integrations (catalog, Razorpay, Shiprocket, mail, coupons)
//   models/       Mongoose schemas
//   middleware/   sessions, RBAC guards, rate limiter
//   lib/          pure utilities (validation, CRUD factory, RBAC definitions, seed)
// -----------------------------------------------------------------------------
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config, UPLOAD_DIR } from './config.js';
import webhookRoutes from './routes/webhooks.js';
import apiRoutes from './routes/index.js';
import { seoFiles } from './routes/site.js';
import { User } from './models/User.js';
import { razorpayEnabled } from './services/razorpay.js';
import { getSettings, pricingRules } from './models/Setting.js';
import { seed } from './lib/seed.js';
import { applyRuntimeConfig } from './services/runtimeConfig.js';

if (config.missing.length) {
  console.error(`\n[config] Missing in server/.env: ${config.missing.join(', ')}`);
  console.error('[config] Copy server/.env.example to server/.env and fill it in.\n');
  process.exit(1);
}

if (config.weakSecrets.length) {
  console.error(`\n[config] Weak secret(s) in server/.env: ${config.weakSecrets.join(', ')}`);
  console.error('[config] Use 32+ random characters (see the generator command in .env.example).\n');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');

// Webhooks first: Razorpay needs the RAW body to verify HMAC signatures.
app.use('/api/webhooks', webhookRoutes);

// JSON parsing (admin saves can be bigger for rich HTML blog/CMS pages).
app.use('/api/admin', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// One line per API call in the terminal (method, path, status, duration).
app.use('/api', (req, res, next) => {
  const t = Date.now();
  res.on('finish', () => console.log(`[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - t}ms`));
  next();
});

if (config.isProd) app.set('trust proxy', 1);

// Uploaded media (images / icons / videos) served statically.
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }));

// Public checkout configuration & shared pricing rules (no secrets).
app.get('/api/config', async (req, res) => {
  let s = null;
  if (mongoose.connection.readyState === 1) s = await getSettings().catch(() => null);
  if (!s) return res.json({ razorpay: razorpayEnabled(), cod: true, rules: null, googleClientId: config.googleClientId });
  res.json({
    razorpay: razorpayEnabled() && s.payments.razorpayEnabled,
    cod: s.payments.codEnabled,
    rules: pricingRules(s),
    labels: { standard: s.shipping.standardLabel, express: s.shipping.expressLabel, tax: s.tax.label },
    currency: s.currency,
    googleClientId: config.googleClientId,
  });
});

// Dynamic /robots.txt and /sitemap.xml from Admin > SEO settings.
app.use(seoFiles);

// Health check.
app.get('/api/health', (req, res) => {
  res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Require DB connection for all API routes below.
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database is not connected yet. Please try again shortly.' });
  }
  return next();
});

// Mount all public & admin API routes.
app.use('/api', apiRoutes);

// Unknown /api routes.
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Last-resort error handler.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('[server]', err);
  res.status(500).json({ error: 'Something went wrong' });
});

app.listen(config.port, () => {
  console.log(`[server] API on http://localhost:${config.port}`);
});

mongoose
  .connect(config.mongoUri)
  .then(async () => {
    console.log('[db] MongoDB connected');
    await User.syncIndexes().catch((err) => console.warn('[db] User index sync warning:', err.message));
    await seed().catch((err) => console.error('[seed] failed:', err.message));
    await applyRuntimeConfig();
  })
  .catch((err) => console.error('[db] MongoDB connection failed:', err.message));
