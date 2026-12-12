// server/src/routes/admin/auth.js
// -----------------------------------------------------------------------------
// Admin session auth routes (/api/admin/auth).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { requireStaff } from '../../middleware/adminSession.js';
import { rateLimit } from '../../middleware/rateLimit.js';
import { login, logout, me, changePassword, updateProfile } from '../../controllers/admin/auth.controller.js';

const router = Router();
router.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 20 }), login);
router.post('/logout', logout);
router.get('/me', requireStaff, me);
router.post('/password', requireStaff, changePassword);
router.post('/profile', requireStaff, updateProfile);

export default router;
