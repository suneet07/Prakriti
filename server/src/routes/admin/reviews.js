// server/src/routes/admin/reviews.js
// -----------------------------------------------------------------------------
// Admin customer reviews routes (/api/admin/reviews).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listReviews, moderateReview, deleteReview } from '../../controllers/admin/reviews.controller.js';

const router = Router();
router.get('/', can('reviews.view'), listReviews);
router.patch('/:id', can('reviews.moderate'), moderateReview);
router.delete('/:id', can('reviews.delete'), deleteReview);

export default router;
