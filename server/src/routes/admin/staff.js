// server/src/routes/admin/staff.js
// -----------------------------------------------------------------------------
// Admin staff management routes (/api/admin/staff).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listStaff, createStaff, updateStaff, deleteStaff } from '../../controllers/admin/staff.controller.js';

const router = Router();
router.get('/', can('staff.view'), listStaff);
router.post('/', can('staff.create'), createStaff);
router.patch('/:id', can('staff.update'), updateStaff);
router.delete('/:id', can('staff.delete'), deleteStaff);

export default router;
