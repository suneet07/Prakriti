// server/src/routes/admin/activity.js
// -----------------------------------------------------------------------------
// Admin activity log routes (/api/admin/activity).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listActivity } from '../../controllers/admin/activity.controller.js';

const router = Router();
router.get('/', can('activity.view'), listActivity);

export default router;
