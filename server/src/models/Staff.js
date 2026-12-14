// server/src/models/Staff.js
// -----------------------------------------------------------------------------
// An admin-panel account (store staff). Kept SEPARATE from customer accounts
// (models/User.js) so a customer login can never reach the admin panel, and so
// staff sign in with their own server-side session (express-session, see
// middleware/adminSession.js), not the customer cookie.
//
// role      key of a Role document (models/Role.js), e.g. 'order_manager'
// active    false = blocked from signing in (instead of deleting the account)
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';

const staffSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    designation: { type: String, trim: true }, // e.g. "Warehouse lead" (just a label)
    passwordHash: { type: String, required: true, select: false }, // never sent anywhere
    role: { type: String, required: true, default: 'viewer' },
    active: { type: Boolean, default: true },
    lastLoginAt: Date,
    failedLogins: { type: Number, default: 0 }, // reset on a good login
    lockedUntil: Date,                          // set after too many wrong passwords
    // When the password last changed. Sessions signed in BEFORE this moment
    // are ended by requireStaff (so a reset really locks out an old login).
    passwordChangedAt: Date,
  },
  { timestamps: true }
);

/* What the panel may see about a staff member (no hash, no lock data).
   role = the Role document (optional) for its name and permissions. */
staffSchema.methods.toPublic = function toPublic(role) {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    phone: this.phone || '',
    designation: this.designation || '',
    role: this.role,
    roleName: role?.name ?? this.role,
    permissions: role ? role.effectivePermissions() : undefined,
    active: this.active,
    lastLoginAt: this.lastLoginAt,
    createdAt: this.createdAt,
  };
};

export const Staff = mongoose.model('Staff', staffSchema);
