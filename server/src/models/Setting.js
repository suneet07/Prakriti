// server/src/models/Setting.js
// -----------------------------------------------------------------------------
// Store settings edited from the admin panel (Settings page). One document
// per key. Only NON-secret values live here (fees, package sizes, toggles).
// API keys and passwords stay in server/.env and are never shown in the panel.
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

/* Defaults for every setting the panel can change. */
export const SETTING_DEFAULTS = {
  storeName: 'Prakritik',
  supportEmail: '',
  supportPhone: '',
  gstin: '',                      // printed on invoices
  invoiceAddress: '',             // seller address on invoices
  codEnabled: true,               // offer Cash on Delivery at checkout
  razorpayEnabled: true,          // offer Razorpay (only works when keys are set)
  defaultPackage: { weight: 0.5, length: 20, breadth: 15, height: 10 }, // kg / cm for Shiprocket
  lowStockDefault: 5,
};

/** All settings as one object (defaults filled in). */
export async function getSettings() {
  const docs = await Setting.find();
  const out = structuredClone(SETTING_DEFAULTS);
  for (const d of docs) if (d.key in SETTING_DEFAULTS) out[d.key] = d.value;
  return out;
}

/** Save some settings (unknown keys are ignored). */
export async function saveSettings(patch) {
  const keys = Object.keys(patch).filter((k) => k in SETTING_DEFAULTS);
  await Promise.all(keys.map((key) => Setting.updateOne({ key }, { $set: { value: patch[key] } }, { upsert: true })));
  return getSettings();
}
