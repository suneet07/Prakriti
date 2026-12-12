// server/src/routes/admin/roles.js
// -----------------------------------------------------------------------------
// Admin RBAC roles routes (/api/admin/roles).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listRoles, createRole, updateRole, deleteRole } from '../../controllers/admin/roles.controller.js';

const router = Router();
router.get('/', can('roles.view'), listRoles);
router.post('/', can('roles.manage'), createRole);
router.patch('/:id', can('roles.manage'), updateRole);
router.delete('/:id', can('roles.manage'), deleteRole);

export default router;
