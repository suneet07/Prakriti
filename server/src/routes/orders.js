// server/src/routes/orders.js
// -----------------------------------------------------------------------------
// Customer orders routes (/api/orders).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { requireAuth } from '../middleware/session.js';
import { rateLimit } from '../middleware/rateLimit.js';
import {
  createOrder,
  retryPayment,
  verifyPayment,
  trackOrder,
  listMyOrders,
  getOrderByKey,
} from '../controllers/orders.controller.js';

const router = Router();
router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 15 }), requireAuth, createOrder);
router.post('/:number/pay', rateLimit({ windowMs: 10 * 60_000, max: 20 }), retryPayment);
router.post('/:number/verify', rateLimit({ windowMs: 10 * 60_000, max: 30 }), verifyPayment);
router.post('/track', rateLimit({ windowMs: 10 * 60_000, max: 20 }), trackOrder);
router.get('/', requireAuth, listMyOrders);
router.get('/:number', getOrderByKey);

export default router;
