// server/src/routes/admin/settings.js
// -----------------------------------------------------------------------------
// Settings & Access > General, Currency, GST & taxes, Payment methods,
// Shipping methods & API, Header & footer, Branding, Credentials & SMTP,
// Google Reviews. All AJAX:
//
//   GET   /                    every settings group + which keys are set
//   PATCH /group/:group        save one group (e.g. /group/tax)
//   PUT   /secrets             { razorpayKeySecret: '...', smtpPassword: '' }
//                              set ('' clears) API keys; never sent back
//   POST  /test/razorpay       read-only call that proves the keys work
//   POST  /test/shiprocket     Shiprocket login + a serviceability check
//   POST  /test/delhivery      Delhivery pincode check with the token
//   POST  /test/smtp           { to } sends a real test email
//   POST  /test/google-reviews fetch reviews now (and refresh the cache)
//
// Which permission each group needs is in GROUP_PERMS. API keys need
// credentials.manage, a separate permission from ordinary settings.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { config } from '../../config.js';
import { getSettings, saveGroup, SETTING_DEFAULTS, setInternal } from '../../models/Setting.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { razorpayEnabled, razorpayTestMode } from '../../lib/razorpay.js';
import { shiprocketLive, checkServiceability } from '../../lib/shiprocket.js';
import { secretStatus, saveSecrets, SECRETS, applyRuntimeConfig } from '../../lib/runtimeConfig.js';
import { sendMail } from '../../lib/mailer.js';
import { clearSiteCache, fetchGoogleReviews } from '../site.js';

const router = Router();

/* view / update permission per group */
const GROUP_PERMS = {
  general: ['settings.view', 'settings.update'], contact: ['settings.view', 'content.manage'], tax: ['settings.view', 'settings.update'],
  currency: ['settings.view', 'settings.update'], payments: ['settings.view', 'settings.update'], shipping: ['settings.view', 'settings.update'],
  inventory: ['settings.view', 'settings.update'], headerFooter: ['content.view', 'content.manage'], branding: ['content.view', 'content.manage'],
  smtp: ['credentials.view', 'credentials.manage'], google: ['credentials.view', 'credentials.manage'],
  googleReviews: ['google_reviews.view', 'google_reviews.manage'], seo: ['seo.view', 'seo.manage'],
};
const anyView = (req) => Object.values(GROUP_PERMS).some(([v]) => req.permissions.has(v));

/* Extra checks beyond "right type" for some fields. Returns { field: message }. */
function validate(group, v) {
  const e = {};
  const email = (x) => !x || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
  if (group === 'general') {
    if (!email(v.adminEmail)) e.adminEmail = 'Enter a valid email.';
    if (v.whatsapp && !/^\+?\d{10,15}$/.test(v.whatsapp.replace(/[\s-]/g, ''))) e.whatsapp = 'Use the format +919876543210.';
    if ('siteName' in v && !v.siteName) e.siteName = 'The store needs a name.';
  }
  if (group === 'contact' && !email(v.email)) e.email = 'Enter a valid email.';
  if (group === 'tax') {
    if (v.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v.gstin.toUpperCase())) e.gstin = 'GSTIN looks wrong (15 characters, e.g. 07ABCDE1234F1Z5).';
    if ('defaultRate' in v && ![0, 3, 5, 12, 18, 28, 40].includes(Number(v.defaultRate))) e.defaultRate = 'Choose a GST slab.';
  }
  if (group === 'payments' && v.codEnabled === false && v.razorpayEnabled === false) e.codEnabled = 'Keep at least one payment method on.';
  if (group === 'shipping') {
    if (v.pickupPincode && !/^\d{6}$/.test(v.pickupPincode)) e.pickupPincode = 'Enter a 6-digit PIN code.';
    for (const k of ['packageWeight', 'packageLength', 'packageBreadth', 'packageHeight']) if (k in v && !(Number(v[k]) > 0)) e[k] = 'Must be more than 0.';
    if (v.standardEnabled === false && v.expressEnabled === false) e.standardEnabled = 'Keep at least one delivery option on.';
  }
  if (group === 'smtp') {
    for (const k of ['fromEmail', 'adminAlertEmail', 'user']) if (k !== 'user' && !email(v[k])) e[k] = 'Enter a valid email.';
    if (v.driver === 'smtp' && !v.host) e.host = 'Enter the SMTP host (e.g. smtp.titan.email).';
  }
  if (group === 'currency' && v.code && !/^[A-Z]{3}$/.test(v.code)) e.code = 'Use a 3-letter ISO code like INR.';
  return e;
}

/* Status of the integrations for the panel's badges. */
function integrations(req, s) {
  const base = (s.general.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  return {
    razorpay: { configured: razorpayEnabled(), testMode: razorpayEnabled() ? razorpayTestMode() : null, webhook: !!config.razorpayWebhookSecret, webhookUrl: `${base}/api/webhooks/razorpay` },
    shiprocket: { configured: !!(config.shiprocketEmail && config.shiprocketPassword), live: shiprocketLive(), webhook: !!config.shiprocketWebhookToken, webhookUrl: `${base}/api/webhooks/shiprocket` },
    delhivery: { configured: !!config.delhiveryToken, webhookUrl: `${base}/api/webhooks/delhivery` },
    google: { redirectUri: `${base}/login`, clientIdFromEnv: !s.google.clientId && !!config.googleClientId },
    session: { hours: config.adminSessionHours, ownSecret: !!process.env.SESSION_SECRET, secretsKey: !!process.env.SECRETS_KEY },
    adminLoginUrl: `${base}/admin/login`,
  };
}

router.get('/', async (req, res, next) => {
  try {
    if (!anyView(req)) return res.status(403).json({ error: 'You do not have permission to see settings.' });
    const s = await getSettings();
    // Send only the groups this person may see.
    const visible = Object.fromEntries(Object.entries(s).filter(([g]) => req.permissions.has(GROUP_PERMS[g]?.[0])));
    const out = { settings: visible, integrations: integrations(req, s) };
    if (req.permissions.has('credentials.view')) out.secrets = await secretStatus();
    return res.json(out);
  } catch (err) { return next(err); }
});

router.patch('/group/:group', async (req, res, next) => {
  try {
    const g = req.params.group;
    if (!SETTING_DEFAULTS[g]) return res.status(404).json({ error: 'Unknown settings section.' });
    if (!req.permissions.has(GROUP_PERMS[g][1])) return res.status(403).json({ error: 'You do not have permission to change these settings.' });
    const body = req.body ?? {};
    const cur = (await getSettings())[g];
    const details = validate(g, { ...cur, ...body });
    if (Object.keys(details).length) return res.status(400).json({ error: 'Please check the highlighted fields.', details });
    if (g === 'tax' && body.gstin) body.gstin = String(body.gstin).toUpperCase();
    const s = await saveGroup(g, body);
    await applyRuntimeConfig();
    clearSiteCache();
    await logActivity(req, 'settings.update', g, `Changed ${g} settings: ${Object.keys(body).filter((k) => k in SETTING_DEFAULTS[g]).join(', ')}`);
    return res.json({ group: g, value: s[g], integrations: integrations(req, s) });
  } catch (err) { return next(err); }
});

router.put('/secrets', can('credentials.manage'), async (req, res, next) => {
  try {
    const patch = Object.fromEntries(Object.entries(req.body ?? {}).filter(([k]) => SECRETS[k]));
    const changed = await saveSecrets(patch, req.staff.email);
    await logActivity(req, 'credentials.update', '', `Changed API keys: ${changed.map((k) => SECRETS[k].label).join(', ') || 'none'}`);
    return res.json({ secrets: await secretStatus(), integrations: integrations(req, await getSettings()) });
  } catch (err) { return next(err); }
});

/* ---------- Connection tests ---------- */
router.post('/test/razorpay', can('settings.update'), async (req, res) => {
  if (!razorpayEnabled()) return res.status(400).json({ error: 'Add the Razorpay Key ID and Key Secret first.' });
  try {
    const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
    const r = await fetch('https://api.razorpay.com/v1/payments?count=1', { headers: { Authorization: `Basic ${auth}` } });
    if (!r.ok) return res.status(502).json({ error: `Razorpay said ${r.status}: check the key id and secret.` });
    return res.json({ ok: true, message: `Connected to Razorpay (${razorpayTestMode() ? 'TEST mode, no real money' : 'LIVE mode'}).` });
  } catch (err) { return res.status(502).json({ error: `Could not reach Razorpay: ${err.message}` }); }
});

router.post('/test/shiprocket', can('settings.update'), async (req, res) => {
  if (!shiprocketLive()) return res.json({ ok: true, mock: true, message: 'Shiprocket is in MOCK mode (no API user set, or switched off). Shipments, AWBs and tracking are simulated.' });
  try {
    const r = await checkServiceability({ deliveryPincode: '110001', weight: 0.5, cod: false, declaredValue: 500 });
    return res.json({ ok: true, message: `Connected to Shiprocket. ${r.couriers.length} couriers serve PIN 110001 from your pickup PIN.` });
  } catch (err) { return res.status(502).json({ error: err.message }); }
});

router.post('/test/delhivery', can('settings.update'), async (req, res) => {
  if (!config.delhiveryToken) return res.status(400).json({ error: 'Add the Delhivery API token first.' });
  const s = await getSettings();
  const host = s.shipping.delhiveryEnv === 'production' ? 'https://track.delhivery.com' : 'https://staging-express.delhivery.com';
  try {
    const r = await fetch(`${host}/c/api/pin-codes/json/?filter_codes=${s.shipping.pickupPincode}`, { headers: { Authorization: `Token ${config.delhiveryToken}` } });
    if (!r.ok) return res.status(502).json({ error: `Delhivery said ${r.status}: check the token and environment.` });
    const j = await r.json();
    return res.json({ ok: true, message: `Connected to Delhivery (${s.shipping.delhiveryEnv}). Pickup PIN ${s.shipping.pickupPincode} ${j.delivery_codes?.length ? 'is serviceable' : 'was not found'}.` });
  } catch (err) { return res.status(502).json({ error: `Could not reach Delhivery: ${err.message}` }); }
});

router.post('/test/smtp', can('credentials.manage'), async (req, res) => {
  const to = String(req.body?.to || req.staff.email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return res.status(400).json({ error: 'Enter a valid email to send the test to.' });
  try {
    const r = await sendMail({ to, subject: 'Test email from the Prakritik admin', html: '<p>Your SMTP settings work. 🎉</p>', text: 'Your SMTP settings work.' }, { throwErrors: true });
    return res.json({ ok: true, message: r.logged ? 'Mail driver is "Log only": the email was written to the server log, not sent. Switch the driver to SMTP to really send.' : `Test email sent to ${to}.` });
  } catch (err) { return res.status(502).json({ error: `SMTP error: ${err.message}` }); }
});

router.post('/test/google-reviews', can('google_reviews.manage'), async (req, res) => {
  try {
    const s = (await getSettings()).googleReviews;
    const data = await fetchGoogleReviews(s);
    await setInternal('googleReviews', { at: Date.now(), data });
    return res.json({ ok: true, message: `Found ${data.name || 'the business'}: rating ${data.rating ?? '–'} from ${data.total} reviews; ${data.reviews.length} shown (rating ${s.minRating}+).`, data });
  } catch (err) { return res.status(502).json({ error: err.message }); }
});

export default router;
