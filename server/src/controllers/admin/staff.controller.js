// server/src/controllers/admin/staff.controller.js
// -----------------------------------------------------------------------------
// Admin staff management handlers (/api/admin/staff).
// -----------------------------------------------------------------------------
import { Staff } from '../../models/Staff.js';
import { Role } from '../../models/Role.js';
import { logActivity } from '../../models/Activity.js';
import { hashPassword } from '../../lib/passwords.js';
import { str, EMAIL_RE } from '../../lib/validate.js';
import { SUPER_ADMIN } from '../../lib/rbac.js';
import { holdsAll } from '../../middleware/adminSession.js';

const roleMap = async () => new Map((await Role.find()).map((r) => [r.key, r]));
const isSuper = (req) => req.staff.role === SUPER_ADMIN;

/* AUDIT FIX: a non-Super-Admin may only create / edit / delete staff whose
   role has NO permission they lack themselves. Otherwise e.g. an Order
   Manager with "Staff: edit" could reset the Admin's password and sign in
   as them, or give a new account the Admin role. */
const roleWithin = async (req, key) => holdsAll(req, (await Role.findOne({ key }))?.effectivePermissions() ?? []);

export async function listStaff(req, res, next) {
  try {
    const [list, roles] = await Promise.all([Staff.find().sort({ createdAt: 1 }), roleMap()]);
    return res.json({ items: list.map((s) => ({ ...s.toPublic(roles.get(s.role)), permissions: undefined, isMe: s._id.equals(req.staff._id) })) });
  } catch (err) {
    return next(err);
  }
}

export async function createStaff(req, res, next) {
  try {
    const b = req.body ?? {};
    const data = { name: str(b.name, 80), email: str(b.email, 120).toLowerCase(), phone: str(b.phone, 20), designation: str(b.designation, 60), role: str(b.role, 40) };
    const password = typeof b.password === 'string' ? b.password : '';
    const details = {};
    if (data.name.length < 2) details.name = 'Enter a name.';
    if (!EMAIL_RE.test(data.email)) details.email = 'Enter a valid email.';
    else if (await Staff.exists({ email: data.email })) details.email = 'This email already has an admin account.';
    if (password.length < 8) details.password = 'Use at least 8 characters.';
    else if (password.length > 128) details.password = 'Use 128 characters or fewer.';
    if (!(await Role.exists({ key: data.role }))) details.role = 'Choose a role.';
    if (data.role === SUPER_ADMIN && !isSuper(req)) details.role = 'Only a Super Admin can create another Super Admin.';
    else if (data.role && !(await roleWithin(req, data.role))) details.role = 'You can only give a role whose permissions you have yourself.';
    if (Object.keys(details).length) return res.status(400).json({ error: 'Please check the highlighted fields.', details });
    const s = await Staff.create({ ...data, passwordHash: hashPassword(password) });
    await logActivity(req, 'staff.create', s.email, `Added ${s.name} as ${s.role}`);
    return res.status(201).json({ staff: s.toPublic((await roleMap()).get(s.role)) });
  } catch (err) {
    return next(err);
  }
}

export async function updateStaff(req, res, next) {
  try {
    const s = await Staff.findById(req.params.id).catch(() => null);
    if (!s) return res.status(404).json({ error: 'Staff member not found' });
    const b = req.body ?? {};
    const me = s._id.equals(req.staff._id);
    if (s.role === SUPER_ADMIN && !isSuper(req)) return res.status(403).json({ error: 'Only a Super Admin can edit a Super Admin.' });
    if (!me && !(await roleWithin(req, s.role))) return res.status(403).json({ error: 'This person has permissions you do not have, so only a Super Admin can edit them.' });
    const changes = [];

    if ('name' in b) { const n = str(b.name, 80); if (n.length >= 2) s.name = n; }
    if ('phone' in b) s.phone = str(b.phone, 20);
    if ('designation' in b) s.designation = str(b.designation, 60);
    if ('role' in b && b.role !== s.role) {
      if (me) return res.status(400).json({ error: 'You can not change your own role.' });
      if (!(await Role.exists({ key: b.role }))) return res.status(400).json({ error: 'Unknown role.' });
      if (b.role === SUPER_ADMIN && !isSuper(req)) return res.status(403).json({ error: 'Only a Super Admin can make someone Super Admin.' });
      if (!(await roleWithin(req, b.role))) return res.status(403).json({ error: 'You can only give a role whose permissions you have yourself.' });
      if (s.role === SUPER_ADMIN && (await Staff.countDocuments({ role: SUPER_ADMIN, active: true })) <= 1) return res.status(400).json({ error: 'Keep at least one active Super Admin.' });
      changes.push(`role ${s.role} → ${b.role}`);
      s.role = b.role;
    }
    if ('active' in b && !!b.active !== s.active) {
      if (me) return res.status(400).json({ error: 'You can not block yourself.' });
      if (!b.active && s.role === SUPER_ADMIN && (await Staff.countDocuments({ role: SUPER_ADMIN, active: true })) <= 1) return res.status(400).json({ error: 'Keep at least one active Super Admin.' });
      s.active = !!b.active;
      changes.push(s.active ? 'unblocked' : 'blocked');
    }
    if (b.password) {
      if (String(b.password).length < 8) return res.status(400).json({ error: 'Password needs at least 8 characters.', details: { password: 'Use at least 8 characters.' } });
      if (String(b.password).length > 128) return res.status(400).json({ error: 'Use 128 characters or fewer.', details: { password: 'Use 128 characters or fewer.' } });
      s.passwordHash = hashPassword(String(b.password));
      s.passwordChangedAt = new Date(); // signs out that person's open sessions
      s.lockedUntil = undefined;
      s.failedLogins = 0;
      changes.push('password reset');
    }
    await s.save();
    await logActivity(req, 'staff.update', s.email, `Edited ${s.name}${changes.length ? `: ${changes.join(', ')}` : ''}`);
    return res.json({ staff: s.toPublic((await roleMap()).get(s.role)) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteStaff(req, res, next) {
  try {
    const s = await Staff.findById(req.params.id).catch(() => null);
    if (!s) return res.status(404).json({ error: 'Staff member not found' });
    if (s._id.equals(req.staff._id)) return res.status(400).json({ error: 'You can not delete your own account.' });
    if (s.role === SUPER_ADMIN && !isSuper(req)) return res.status(403).json({ error: 'Only a Super Admin can delete a Super Admin.' });
    if (!(await roleWithin(req, s.role))) return res.status(403).json({ error: 'This person has permissions you do not have, so only a Super Admin can delete them.' });
    if (s.role === SUPER_ADMIN && (await Staff.countDocuments({ role: SUPER_ADMIN, active: true })) <= 1) return res.status(400).json({ error: 'Keep at least one active Super Admin.' });
    await s.deleteOne();
    await logActivity(req, 'staff.delete', s.email, `Deleted staff account ${s.name}`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
