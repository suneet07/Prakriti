// server/src/routes/auth.js
// -----------------------------------------------------------------------------
// Customer authentication routes (/api/auth).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { register, login, googleAuth, me, logout } from '../controllers/auth.controller.js';

const router = Router();
router.post('/register', rateLimit({ windowMs: 10 * 60_000, max: 15 }), register);
router.post('/login', rateLimit({ windowMs: 10 * 60_000, max: 20 }), login);
router.post('/google', googleAuth);
router.get('/me', requireAuth, me);
router.post('/logout', logout);

export default router;
