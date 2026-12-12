// server/src/index.js
// -----------------------------------------------------------------------------
// Prakritik API server (the "E" + "N" of MERN), port 5000 by default.
//
// In development the React app (Vite, port 5173) proxies every /api request
// here (see vite.config.js), so browser and API share one origin and the
// session cookie just works, no CORS setup needed.
//
// Run:  cd server  ->  npm install  ->  copy .env.example to .env  ->  npm run dev
// -----------------------------------------------------------------------------
import express from 'express';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config, UPLOAD_DIR } from './config.js';
import authRoutes from './routes/auth.js';
import orderRoutes from './routes/orders.js';
import quoteRoutes from './routes/quotes.js';
import contactRoutes from './routes/contact.js';
import reviewRoutes from './routes/reviews.js';
import catalogRoutes from './routes/catalog.js';
import webhookRoutes from './routes/webhooks.js';
import adminRoutes from './routes/admin/index.js';
import { User } from './models/User.js';
import { razorpayEnabled } from './lib/razorpay.js';
import { getSettings, pricingRules } from './models/Setting.js';
import { seed } from './lib/seed.js';
import siteRoutes, { seoFiles } from './routes/site.js';
import { applyRuntimeConfig } from './lib/runtimeConfig.js';

if (config.missing.length) {
  console.error(`\n[config] Missing in server/.env: ${config.missing.join(', ')}`);
  console.error('[config] Copy server/.env.example to server/.env and fill it in.\n');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
// Webhooks first: they need the RAW body to check signatures, so they must
// come before express.json() (which would parse the body away).
app.use('/api/webhooks', webhookRoutes);
// Admin saves can be bigger (blog posts and pages are rich HTML).
app.use('/api/admin', express.json({ limit: '1mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// One line per API call in the terminal (method, path, status, time) to make debugging easy.
app.use('/api', (req, res, next) => {
  const t = Date.now();
  res.on('finish', () => console.log(`[api] ${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now() - t}ms`));
  next();
});

// Behind a proxy in production (for correct client IPs in the rate limiter).
if (config.isProd) app.set('trust proxy', 1);

// Uploaded product photos (admin panel > Products). Random file names, images only.
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true, index: false }));

// What the checkout can offer and the money rules it must use (no secrets).
// Razorpay needs keys AND the switch on in Admin > Payment methods; COD, GST,
// delivery fees and express delivery are all set in the admin panel.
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

// robots.txt + sitemap.xml, built from Admin > SEO settings and live content.
app.use(seoFiles);

// Quick check that the API (and the database) are up.
app.get('/api/health', (req, res) => {
  res.json({ ok: true, db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Database must be connected for anything below this line.
app.use('/api', (req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: 'Database is not connected yet. Please try again shortly.' });
  }
  return next();
});

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/quotes', quoteRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/site', siteRoutes); // public storefront content (menus, banners, CMS, blog, coupons, RFQ)
app.use('/api/admin', adminRoutes); // admin panel (session login + RBAC), see routes/admin/index.js

// Unknown /api routes.
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Last-resort error handler: log it, never leak details to the browser.
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error('[server]', err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Start listening right away; connect to MongoDB in the background.
app.listen(config.port, () => {
  console.log(`[server] API on http://localhost:${config.port}`);
});

mongoose
  .connect(config.mongoUri)
  .then(async () => {
    console.log('[db] MongoDB connected');
    await User.syncIndexes().catch((err) => console.warn('[db] User index sync warning:', err.message));
    // Roles, first admin and the catalogue (only fills in what's missing).
    await seed().catch((err) => console.error('[seed] failed:', err.message));
    // API keys saved in the admin panel override .env (see lib/runtimeConfig.js).
    await applyRuntimeConfig();
  })
  .catch((err) => console.error('[db] MongoDB connection failed:', err.message));
