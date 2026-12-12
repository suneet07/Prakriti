// server/src/routes/admin/dashboard.js
// -----------------------------------------------------------------------------
// Admin dashboard route (/api/admin/dashboard).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { getDashboard } from '../../controllers/admin/dashboard.controller.js';

const router = Router();
router.get('/', can('dashboard.view'), getDashboard);

export default router;
