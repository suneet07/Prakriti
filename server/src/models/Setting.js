// server/src/models/Setting.js
// -----------------------------------------------------------------------------
// Store settings edited from the admin panel. One document per GROUP
// (general, contact, tax, shipping ...), value = an object of fields.
//
// SETTING_DEFAULTS below is the full list of groups and fields with their
// defaults. It is also the whitelist: the panel can only save fields that are
// listed here, and each value is cleaned to the type of its default (see
// cleanGroup). Secrets (API keys, passwords) are NOT stored here: they live
// encrypted in models/Secret.js, or in server/.env.
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

export const Setting = mongoose.model('Setting', settingSchema);

/* Every settings group and field, with defaults. */
export const SETTING_DEFAULTS = {
  general: {
    siteName: 'Prakritik',
    tagline: 'Products with purpose. Livelihoods with dignity.',
    siteUrl: '',            // public address, e.g. https://prakritik.in (sitemap, canonical URLs, health scan)
    adminEmail: '',         // where admin alerts go
    whatsapp: '',           // +91XXXXXXXXXX, for the WhatsApp button
  },
  contact: {
    phone: '', email: '', address: '', hours: '',
    instagram: '', facebook: '', youtube: '', pinterest: '', x: '', linkedin: '',
  },
  tax: {
    enabled: true,
    mode: 'inclusive',      // inclusive | exclusive
    defaultRate: 18,        // % used when a product has no slab of its own
    label: 'GST',
    gstin: '',              // printed on invoices
    state: '',              // dispatch state: same-state orders = CGST + SGST, else IGST
    invoiceAddress: '',     // seller address on invoices
  },
  currency: { code: 'INR', symbol: '₹' },
  payments: {
    codEnabled: true,       // offer Cash on Delivery
    razorpayEnabled: true,  // offer Razorpay (needs keys)
    stripeEnabled: false,   // keys can be saved; checkout uses Razorpay + COD today
    phonepeEnabled: false,
  },
  shipping: {
    standardEnabled: true, standardLabel: 'Standard delivery', standardFee: 79, freeAbove: 999, standardEta: '4–6 business days',
    expressEnabled: false, expressLabel: 'Express delivery', expressFee: 149, expressEta: '1–3 business days',
    codFee: 0,              // extra ₹ for Cash on Delivery
    codMax: 0,              // max order value for COD, 0 = no limit
    pickupPincode: '110001',
    packageWeight: 0.5, packageLength: 20, packageBreadth: 15, packageHeight: 10, // kg / cm, default parcel
    shiprocketEnabled: true,
    pickupLocation: 'Primary', // pickup address NAME in Shiprocket
    delhiveryEnabled: false,
    delhiveryEnv: 'staging',   // staging | production
    delhiveryWarehouse: '',
  },
  inventory: { lowStockDefault: 5 },
  headerFooter: {
    announcementOn: true,
    announcements: '',      // messages separated by |
    announcementCtaText: '', announcementCtaUrl: '',
    footerAbout: '',
    footerBannerHeading: '', footerBannerSubtitle: '', footerCtaText: '', footerCtaUrl: '',
    copyright: '',
  },
  branding: {
    siteLogo: '', footerLogo: '', adminLogo: '', favicon: '', adminFavicon: '',
    adminTheme: 'light',    // default panel theme for new staff
    promoShow: false, promoLabel: '', promoTitle: '', promoDescription: '', promoButtonText: '', promoButtonLink: '', promoImage: '',
  },
  smtp: {
    driver: 'log',          // smtp | log (emails written to the server log only)
    host: '', port: 587, encryption: 'tls', // tls (STARTTLS, 587) | ssl (465) | none
    user: '', fromEmail: '', fromName: 'Prakritik',
    adminAlertEmail: '',
    orderAlerts: true,      // email the admin on every new order
    customerConfirmations: true, // email customers their order confirmation
  },
  google: {
    clientId: '',           // Google sign-in client id ('' = GOOGLE_CLIENT_ID from .env)
    pagespeedTarget: '',    // URL to audit ('' = general.siteUrl)
  },
  googleReviews: {
    enabled: false, placeId: '', query: '', reviewLink: '', language: 'en', region: 'in',
    minRating: 5, limit: 6, cacheMinutes: 720,
    title: 'Loved by our customers', subtitle: 'Reviews from Google',
  },
  seo: {
    titleSuffix: ' | Prakritik',
    defaultDescription: '',
    defaultOgImage: '',
    orgName: 'Prakritik', orgLogo: '', orgPhone: '', orgEmail: '',
    socialLinks: '',        // one URL per line (Organization sameAs)
    searchAction: true,     // sitelinks search box schema
    defaultIndex: true, defaultFollow: true,
    productPriority: 0.8, categoryPriority: 0.7, pagePriority: 0.5, blogPriority: 0.6,
    robotsDisallow: '/admin\n/checkout\n/account', // one path per line
    headCode: '', bodyCode: '', footerCode: '',    // pasted tracking / verification snippets
  },
};

export const SETTING_GROUPS = Object.keys(SETTING_DEFAULTS);

/* Fields that may hold URLs (cleaned to / or https://). */
const URL_FIELDS = /(Url|Link|Logo|Image|logo|Favicon|favicon|instagram|facebook|youtube|pinterest|^x$|linkedin|siteUrl|reviewLink|pagespeedTarget)$/;
/* Fields that may be long (code snippets, addresses, lists). */
const LONG = { headCode: 20000, bodyCode: 20000, footerCode: 20000, robotsDisallow: 2000, socialLinks: 2000, announcements: 1000, footerAbout: 800, promoDescription: 400, address: 400, invoiceAddress: 400, defaultDescription: 300 };

/** Clean one group's patch to the types of its defaults (unknown fields dropped). */
export function cleanGroup(group, patch = {}) {
  const def = SETTING_DEFAULTS[group];
  const out = {};
  for (const [k, d] of Object.entries(def)) {
    if (!(k in patch)) continue;
    const v = patch[k];
    if (typeof d === 'boolean') out[k] = v === true || v === 'true';
    else if (typeof d === 'number') { const n = Number(v); out[k] = Number.isFinite(n) && n >= 0 ? n : d; }
    else {
      let s = typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, LONG[k] || 300) : '';
      if (URL_FIELDS.test(k) && s && !/^(\/(?!\/)|https?:\/\/)/i.test(s)) s = /^[\w.-]+\.[a-z]{2,}/i.test(s) ? `https://${s}` : '';
      out[k] = s;
    }
  }
  return out;
}

/** All settings: { general: {...}, tax: {...}, ... } with defaults filled in. */
export async function getSettings() {
  const docs = await Setting.find({ key: { $in: SETTING_GROUPS } });
  const out = structuredClone(SETTING_DEFAULTS);
  for (const d of docs) if (d.value && typeof d.value === 'object') Object.assign(out[d.key], cleanGroup(d.key, d.value));
  return out;
}

/** Save fields of one group (cleaned). Returns all settings. */
export async function saveGroup(group, patch) {
  if (!SETTING_DEFAULTS[group]) throw new Error(`Unknown settings group: ${group}`);
  const clean = cleanGroup(group, patch);
  const cur = await Setting.findOne({ key: group });
  await Setting.updateOne({ key: group }, { $set: { value: { ...(cur?.value || {}), ...clean } } }, { upsert: true });
  return getSettings();
}

/** Internal values that are not admin fields (e.g. last SEO health scan). */
export async function getInternal(key) { return (await Setting.findOne({ key: `_${key}` }))?.value ?? null; }
export async function setInternal(key, value) { await Setting.updateOne({ key: `_${key}` }, { $set: { value } }, { upsert: true }); }

/**
 * One-time move from the first admin version (flat keys like storeName,
 * codEnabled, defaultPackage) into the groups above. Safe to run on every start.
 */
export async function migrateOldSettings() {
  const old = await Setting.find({ key: { $in: ['storeName', 'supportEmail', 'supportPhone', 'gstin', 'invoiceAddress', 'codEnabled', 'razorpayEnabled', 'defaultPackage', 'lowStockDefault'] } });
  if (!old.length) return;
  const v = Object.fromEntries(old.map((d) => [d.key, d.value]));
  if ('storeName' in v) await saveGroup('general', { siteName: v.storeName });
  if ('supportEmail' in v || 'supportPhone' in v) await saveGroup('contact', { email: v.supportEmail ?? '', phone: v.supportPhone ?? '' });
  if ('gstin' in v || 'invoiceAddress' in v) await saveGroup('tax', { gstin: v.gstin ?? '', invoiceAddress: v.invoiceAddress ?? '' });
  if ('codEnabled' in v || 'razorpayEnabled' in v) await saveGroup('payments', { codEnabled: v.codEnabled ?? true, razorpayEnabled: v.razorpayEnabled ?? true });
  if (v.defaultPackage) await saveGroup('shipping', { packageWeight: v.defaultPackage.weight, packageLength: v.defaultPackage.length, packageBreadth: v.defaultPackage.breadth, packageHeight: v.defaultPackage.height });
  if ('lowStockDefault' in v) await saveGroup('inventory', { lowStockDefault: v.lowStockDefault });
  await Setting.deleteMany({ _id: { $in: old.map((d) => d._id) } });
}

/** The money rules for src/lib/pricing.js (totalsFor) from the settings. */
export function pricingRules(s) {
  return {
    gstEnabled: s.tax.enabled,
    taxMode: s.tax.mode === 'exclusive' ? 'exclusive' : 'inclusive',
    gstRate: (Number(s.tax.defaultRate) || 0) / 100,
    freeAbove: s.shipping.freeAbove,
    fee: s.shipping.standardFee,
    eta: s.shipping.standardEta,
    expressEnabled: s.shipping.expressEnabled,
    expressFee: s.shipping.expressFee,
    expressEta: s.shipping.expressEta,
    codFee: s.shipping.codFee,
    codMax: s.shipping.codMax,
  };
}

/** Default Shiprocket parcel from the shipping settings. */
export const defaultPackage = (s) => ({ weight: s.shipping.packageWeight, length: s.shipping.packageLength, breadth: s.shipping.packageBreadth, height: s.shipping.packageHeight });
