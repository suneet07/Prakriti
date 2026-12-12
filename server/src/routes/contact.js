// server/src/routes/contact.js
// -----------------------------------------------------------------------------
// Contact page routes (/api/contact).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { rateLimit } from '../middleware/rateLimit.js';
import { submitContact } from '../controllers/contact.controller.js';

const router = Router();
router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 8 }), submitContact);

export default router;
