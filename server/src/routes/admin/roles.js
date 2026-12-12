// server/src/routes/admin/roles.js
// -----------------------------------------------------------------------------
//   GET    /             roles (with staff counts) + the permission catalogue
//   POST   /             { name, description?, permissions[] }  custom role
//   PATCH  /:id          { name?, description?, permissions? }
//   DELETE /:id          custom roles only, and only when nobody has it
// Super Admin is locked (always every permission). System roles can have
// their permissions changed but can't be renamed or deleted.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Role } from '../../models/Role.js';
import { Staff } from '../../models/Staff.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { PERMISSION_GROUPS, cleanPermissions, SUPER_ADMIN } from '../../lib/rbac.js';
import { str } from '../../lib/validate.js';
import { slugify } from './products.js';

const router = Router();

router.get('/', can('roles.view'), async (req, res, next) => {
  try {
    const [roles, counts] = await Promise.all([Role.find().sort({ system: -1, createdAt: 1 }), Staff.aggregate([{ $group: { _id: '$role', n: { $sum: 1 } } }])]);
    const n = new Map(counts.map((c) => [c._id, c.n]));
    return res.json({ items: roles.map((r) => r.toPublic(n.get(r.key) || 0)), groups: PERMISSION_GROUPS });
  } catch (err) {
    return next(err);
  }
});

router.post('/', can('roles.manage'), async (req, res, next) => {
  try {
    const name = str(req.body?.name, 40);
    const key = slugify(name).replace(/-/g, '_');
    if (name.length < 3) return res.status(400).json({ error: 'Role name needs at least 3 characters.', details: { name: 'Role name needs at least 3 characters.' } });
    if (await Role.exists({ key })) return res.status(400).json({ error: 'A role with this name already exists.', details: { name: 'A role with this name already exists.' } });
    const role = await Role.create({ key, name, description: str(req.body?.description, 200), permissions: cleanPermissions(req.body?.permissions) });
    await logActivity(req, 'role.create', key, `Created role "${name}" with ${role.permissions.length} permissions`);
    return res.status(201).json({ role: role.toPublic(0) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', can('roles.manage'), async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id).catch(() => null);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    if (role.key === SUPER_ADMIN) return res.status(400).json({ error: 'Super Admin always has every permission and can not be edited.' });
    // Editing your own role could remove your own access by mistake.
    if (role.key === req.staff.role && 'permissions' in (req.body ?? {}) && !cleanPermissions(req.body.permissions).includes('roles.manage')) {
      return res.status(400).json({ error: 'You can not remove "Roles: manage" from your own role.' });
    }
    if (!role.system && 'name' in req.body) { const n = str(req.body.name, 40); if (n.length >= 3) role.name = n; }
    if ('description' in req.body) role.description = str(req.body.description, 200);
    if ('permissions' in req.body) role.permissions = cleanPermissions(req.body.permissions);
    await role.save();
    await logActivity(req, 'role.update', role.key, `Edited role "${role.name}" (${role.permissions.length} permissions)`);
    return res.json({ role: role.toPublic(await Staff.countDocuments({ role: role.key })) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', can('roles.manage'), async (req, res, next) => {
  try {
    const role = await Role.findById(req.params.id).catch(() => null);
    if (!role) return res.status(404).json({ error: 'Role not found' });
    if (role.system) return res.status(400).json({ error: 'Built-in roles can not be deleted.' });
    const used = await Staff.countDocuments({ role: role.key });
    if (used) return res.status(400).json({ error: `${used} staff member${used > 1 ? 's have' : ' has'} this role. Change their role first.` });
    await role.deleteOne();
    await logActivity(req, 'role.delete', role.key, `Deleted role "${role.name}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
