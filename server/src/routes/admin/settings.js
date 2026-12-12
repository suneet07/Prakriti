// server/src/routes/admin/settings.js
// -----------------------------------------------------------------------------
//   GET   /                     store settings + integration status (no secrets)
//   PATCH /                     save store settings
//   POST  /test/razorpay        check the Razorpay keys work (creates nothing)
//   POST  /test/shiprocket      check the Shiprocket login works
// Secrets (API keys, passwords) are set ONLY in server/.env. The panel shows
// whether each one is set and a masked hint, never the value itself.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { config } from '../../config.js';
import { getSettings, saveSettings } from '../../models/Setting.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { str, EMAIL_RE } from '../../lib/validate.js';
import { razorpayEnabled, razorpayTestMode } from '../../lib/razorpay.js';
import { shiprocketLive, checkServiceability } from '../../lib/shiprocket.js';

const router = Router();

/* "rzp_test_AbCdEf123" -> "rzp_test_••••f123" */
const mask = (s) => (s ? `${s.slice(0, Math.min(9, s.length - 4))}••••${s.slice(-4)}` : '');

/* Integration status for the panel (on/off + hints, never secrets). */
function integrations(req) {
  const base = `${req.protocol}://${req.get('host')}`;
  return {
    razorpay: {
      configured: razorpayEnabled(),
      testMode: razorpayEnabled() ? razorpayTestMode() : null,
      keyId: mask(config.razorpayKeyId),
      webhook: !!config.razorpayWebhookSecret,
      webhookUrl: `${base}/api/webhooks/razorpay`,
    },
    shiprocket: {
      configured: !!(config.shiprocketEmail && config.shiprocketPassword),
      live: shiprocketLive(),
      mock: !shiprocketLive(),
      email: config.shiprocketEmail ? config.shiprocketEmail.replace(/^(.{2}).*(@.*)$/, '$1•••$2') : '',
      pickupLocation: config.shiprocketPickupLocation,
      pickupPincode: config.shiprocketPickupPincode,
      webhook: !!config.shiprocketWebhookToken,
      webhookUrl: `${base}/api/webhooks/shiprocket`,
    },
    session: { hours: config.adminSessionHours, ownSecret: !!process.env.SESSION_SECRET },
  };
}

router.get('/', can('settings.view'), async (req, res, next) => {
  try {
    return res.json({ settings: await getSettings(), integrations: integrations(req) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/', can('settings.update'), async (req, res, next) => {
  try {
    const b = req.body ?? {};
    const patch = {};
    const details = {};
    if ('storeName' in b) patch.storeName = str(b.storeName, 60) || 'Prakritik';
    if ('supportEmail' in b) { patch.supportEmail = str(b.supportEmail, 120); if (patch.supportEmail && !EMAIL_RE.test(patch.supportEmail)) details.supportEmail = 'Enter a valid email.'; }
    if ('supportPhone' in b) patch.supportPhone = str(b.supportPhone, 20);
    if ('gstin' in b) { patch.gstin = str(b.gstin, 15).toUpperCase(); if (patch.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(patch.gstin)) details.gstin = 'GSTIN looks wrong (15 characters, e.g. 07ABCDE1234F1Z5).'; }
    if ('invoiceAddress' in b) patch.invoiceAddress = str(b.invoiceAddress, 300);
    if ('codEnabled' in b) patch.codEnabled = !!b.codEnabled;
    if ('razorpayEnabled' in b) patch.razorpayEnabled = !!b.razorpayEnabled;
    if ('lowStockDefault' in b) patch.lowStockDefault = Math.max(0, Math.floor(Number(b.lowStockDefault) || 0));
    if ('defaultPackage' in b) {
      const d = b.defaultPackage || {};
      const n = (v, max) => { const x = Number(v); return x > 0 && x <= max ? x : null; };
      const pkg = { weight: n(d.weight, 50), length: n(d.length, 200), breadth: n(d.breadth, 200), height: n(d.height, 200) };
      if (Object.values(pkg).some((x) => x === null)) details.defaultPackage = 'Enter weight (kg) and length, breadth, height (cm) above 0.';
      else patch.defaultPackage = pkg;
    }
    if (patch.codEnabled === false && patch.razorpayEnabled === false) details.codEnabled = 'Keep at least one payment method on.';
    if (Object.keys(details).length) return res.status(400).json({ error: 'Please check the highlighted fields.', details });
    const settings = await saveSettings(patch);
    await logActivity(req, 'settings.update', '', `Changed settings: ${Object.keys(patch).join(', ')}`);
    return res.json({ settings, integrations: integrations(req) });
  } catch (err) {
    return next(err);
  }
});

router.post('/test/razorpay', can('settings.update'), async (req, res) => {
  if (!razorpayEnabled()) return res.status(400).json({ error: 'Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to server/.env and restart the server.' });
  try {
    // Listing one payment is read-only and proves the key pair is valid.
    const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
    const r = await fetch('https://api.razorpay.com/v1/payments?count=1', { headers: { Authorization: `Basic ${auth}` } });
    if (!r.ok) return res.status(502).json({ error: `Razorpay said ${r.status}: check the key id and secret.` });
    return res.json({ ok: true, message: `Connected to Razorpay (${razorpayTestMode() ? 'TEST mode, no real money' : 'LIVE mode'}).` });
  } catch (err) {
    return res.status(502).json({ error: `Could not reach Razorpay: ${err.message}` });
  }
});

router.post('/test/shiprocket', can('settings.update'), async (req, res) => {
  if (!shiprocketLive()) return res.json({ ok: true, mock: true, message: 'Shiprocket is in MOCK mode (no credentials set). Shipments, AWBs and tracking are simulated.' });
  try {
    const r = await checkServiceability({ deliveryPincode: '110001', weight: 0.5, cod: false, declaredValue: 500 });
    return res.json({ ok: true, message: `Connected to Shiprocket. ${r.couriers.length} couriers serve PIN 110001 from your pickup PIN.` });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
});

export default router;
