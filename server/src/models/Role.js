// server/src/models/Role.js
// -----------------------------------------------------------------------------
// A role = a named set of permissions (see lib/rbac.js for the list).
//   key          stable id stored on staff accounts, e.g. 'order_manager'
//   system       true for the built-in roles (can't be deleted or renamed)
//   permissions  e.g. ['orders.view', 'orders.update_status']
// -----------------------------------------------------------------------------
import mongoose from 'mongoose';
import { ALL_PERMISSIONS, SUPER_ADMIN } from '../lib/rbac.js';

const roleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    permissions: { type: [String], default: [] },
    system: { type: Boolean, default: false },
    seededPermissions: { type: [String], default: [] }, // what the code last gave a built-in role (see lib/seed.js)
  },
  { timestamps: true }
);

/** Effective permissions: super_admin always gets everything. */
roleSchema.methods.effectivePermissions = function effectivePermissions() {
  return this.key === SUPER_ADMIN ? ALL_PERMISSIONS : this.permissions;
};

roleSchema.methods.toPublic = function toPublic(staffCount = 0) {
  return {
    id: this._id.toString(),
    key: this.key,
    name: this.name,
    description: this.description,
    permissions: this.effectivePermissions(),
    system: this.system,
    locked: this.key === SUPER_ADMIN, // can't be edited at all
    staffCount,
  };
};

export const Role = mongoose.model('Role', roleSchema);
