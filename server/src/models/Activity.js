// server/src/models/Activity.js
// -----------------------------------------------------------------------------
// Activity log: one line per admin action ("Asha changed PRK-7K3D9Q to shipped").
// Shown on the Activity page and on each order's timeline. Read-only: nothing
// in the panel can edit or delete these entries.
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const activitySchema = new mongoose.Schema(
  {
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    staffName: String,     // copied in, so the log still reads well if the account is removed
    action: { type: String, required: true }, // e.g. 'order.status', 'product.update', 'auth.login'
    target: String,        // e.g. 'PRK-7K3D9Q' or a product slug
    detail: String,        // human sentence
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
activitySchema.index({ createdAt: -1 });

export const Activity = mongoose.model('Activity', activitySchema);

/** Write one log line. Never throws (logging must not break the action). */
export async function logActivity(req, action, target, detail) {
  try {
    await Activity.create({
      staff: req.staff?._id,
      staffName: req.staff?.name,
      action,
      target,
      detail,
      ip: req.ip,
    });
  } catch (err) {
    console.warn('[activity] could not log:', err.message);
  }
}
