// server/src/routes/admin/notifications.js
// -----------------------------------------------------------------------------
// Admin notifications routes (/api/admin/notifications).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { listNotifications, markAllRead, markOneRead } from '../../controllers/admin/notifications.controller.js';

const router = Router();
router.get('/', listNotifications);
router.post('/read-all', markAllRead);
router.post('/:id/read', markOneRead);

export default router;
