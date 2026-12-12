// server/src/routes/quotes.js
// -----------------------------------------------------------------------------
// Corporate quote routes (/api/quotes).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { rateLimit } from '../middleware/rateLimit.js';
import { submitQuote } from '../controllers/quotes.controller.js';

const router = Router();
router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 8 }), submitQuote);

export default router;
