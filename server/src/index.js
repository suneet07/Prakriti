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
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import orderRoutes from './routes/orders.js';
import quoteRoutes from './routes/quotes.js';
import contactRoutes from './routes/contact.js';
import reviewRoutes from './routes/reviews.js';
import { User } from './models/User.js';
import { razorpayEnabled } from './lib/razorpay.js';

if (config.missing.length) {
  console.error(`\n[config] Missing in server/.env: ${config.missing.join(', ')}`);
  console.error('[config] Copy server/.env.example to server/.env and fill it in.\n');
  process.exit(1);
}

const app = express();
app.disable('x-powered-by');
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

// What the checkout can offer (no secrets: just on/off).
app.get('/api/config', (req, res) => {
  res.json({ razorpay: razorpayEnabled() });
});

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
  })
  .catch((err) => console.error('[db] MongoDB connection failed:', err.message));
