// server/src/services/runtimeConfig.js
// -----------------------------------------------------------------------------
// Lets the admin panel change API keys and integration settings WITHOUT
// editing server/.env or restarting:
//
//   SECRETS     every key the panel can set (Admin > Credentials, Payment
//               methods, Shipping methods), the config.js field it fills, and
//               the .env name used when nothing is saved in the panel.
//   applyRuntimeConfig()  copies saved secrets + some settings into the shared
//               `config` object. Called at start-up and after every save, so
//               lib/razorpay.js, lib/shiprocket.js ... always read live values.
// -----------------------------------------------------------------------------
import { config } from '../config.js';
import { Secret, encrypt, decrypt } from '../models/Secret.js';
import { getSettings } from '../models/Setting.js';

export const SECRETS = {
  razorpayKeyId: { label: 'Razorpay Key ID', group: 'razorpay', env: 'RAZORPAY_KEY_ID', public: true },
  razorpayKeySecret: { label: 'Razorpay Key Secret', group: 'razorpay', env: 'RAZORPAY_KEY_SECRET' },
  razorpayWebhookSecret: { label: 'Razorpay Webhook Secret', group: 'razorpay', env: 'RAZORPAY_WEBHOOK_SECRET' },
  stripePublishableKey: { label: 'Stripe Publishable Key', group: 'stripe', env: 'STRIPE_PUBLISHABLE_KEY', public: true },
  stripeSecretKey: { label: 'Stripe Secret Key', group: 'stripe', env: 'STRIPE_SECRET_KEY' },
  stripeWebhookSecret: { label: 'Stripe Webhook Secret', group: 'stripe', env: 'STRIPE_WEBHOOK_SECRET' },
  phonepeMerchantId: { label: 'PhonePe Merchant ID', group: 'phonepe', env: 'PHONEPE_MERCHANT_ID', public: true },
  phonepeSaltKey: { label: 'PhonePe Salt Key', group: 'phonepe', env: 'PHONEPE_SALT_KEY' },
  phonepeSaltIndex: { label: 'PhonePe Salt Index', group: 'phonepe', env: 'PHONEPE_SALT_INDEX', public: true },
  shiprocketEmail: { label: 'Shiprocket API user email', group: 'shiprocket', env: 'SHIPROCKET_EMAIL', public: true },
  shiprocketPassword: { label: 'Shiprocket API user password', group: 'shiprocket', env: 'SHIPROCKET_PASSWORD' },
  shiprocketWebhookToken: { label: 'Shiprocket webhook token', group: 'shiprocket', env: 'SHIPROCKET_WEBHOOK_TOKEN' },
  delhiveryToken: { label: 'Delhivery API token', group: 'delhivery', env: 'DELHIVERY_TOKEN' },
  delhiveryWebhookToken: { label: 'Delhivery webhook token', group: 'delhivery', env: 'DELHIVERY_WEBHOOK_TOKEN' },
  smtpPassword: { label: 'SMTP password / app password', group: 'smtp', env: 'SMTP_PASSWORD' },
  googleClientSecret: { label: 'Google OAuth client secret', group: 'google', env: 'GOOGLE_CLIENT_SECRET' },
  googlePlacesKey: { label: 'Google Places API key', group: 'googleReviews', env: 'GOOGLE_PLACES_KEY' },
  pagespeedKey: { label: 'PageSpeed Insights API key', group: 'google', env: 'PAGESPEED_KEY' },
};

/* The value of each secret as .env had it at start-up (fallback). */
const fromEnv = Object.fromEntries(Object.entries(SECRETS).map(([k, s]) => [k, process.env[s.env] || '']));
const envGoogleClientId = config.googleClientId;

/** Re-read saved secrets + settings into `config`. Never throws. */
export async function applyRuntimeConfig() {
  try {
    const docs = await Secret.find();
    const saved = Object.fromEntries(docs.map((d) => [d.key, decrypt(d)]).filter(([, v]) => v));
    for (const k of Object.keys(SECRETS)) config[k] = saved[k] || fromEnv[k];
    const s = await getSettings();
    config.shiprocketPickupLocation = s.shipping.pickupLocation || process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary';
    config.shiprocketPickupPincode = s.shipping.pickupPincode || process.env.SHIPROCKET_PICKUP_PINCODE || '110001';
    config.shiprocketDisabled = !s.shipping.shiprocketEnabled;
    config.googleClientId = s.google.clientId || envGoogleClientId;
  } catch (err) {
    console.log('[runtimeConfig]', err.message);
  }
}

/** "rzp_test_AbCdEf123" -> "••••f123"; public ids show more. */
function hint(key, value) {
  if (!value) return '';
  if (SECRETS[key].public) return value.length > 10 ? `${value.slice(0, Math.min(9, value.length - 4))}••••${value.slice(-4)}` : value;
  return `••••${value.slice(-4)}`;
}

/** Status of every secret for the panel: { key: { label, group, set, source, hint } }. */
export async function secretStatus() {
  const docs = await Secret.find();
  const saved = Object.fromEntries(docs.map((d) => [d.key, d]));
  return Object.fromEntries(Object.entries(SECRETS).map(([k, s]) => {
    const inDb = saved[k] && decrypt(saved[k]);
    const value = inDb || fromEnv[k];
    return [k, { label: s.label, group: s.group, set: !!value, source: inDb ? 'panel' : fromEnv[k] ? 'env' : '', hint: hint(k, value), updatedAt: saved[k]?.updatedAt || null }];
  }));
}

/** Save (or clear with '') some secrets, then reload config. */
export async function saveSecrets(patch, by) {
  const changed = [];
  for (const [k, v] of Object.entries(patch || {})) {
    if (!SECRETS[k] || typeof v !== 'string') continue;
    const value = v.trim().slice(0, 500);
    if (!value) await Secret.deleteOne({ key: k });
    else await Secret.updateOne({ key: k }, { $set: { ...encrypt(value), hint: value.slice(-4), updatedBy: by } }, { upsert: true });
    changed.push(k);
  }
  await applyRuntimeConfig();
  return changed;
}
