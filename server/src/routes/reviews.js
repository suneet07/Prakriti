// server/src/routes/reviews.js
// -----------------------------------------------------------------------------
// Customer reviews routes (/api/reviews).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { listLatestReviews, listProductReviews, upsertReview } from '../controllers/reviews.controller.js';

const router = Router();
router.get('/latest', listLatestReviews);
router.get('/', listProductReviews);
router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 10 }), requireAuth, upsertReview);

export default router;
