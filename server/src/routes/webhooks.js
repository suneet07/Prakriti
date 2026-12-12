// server/src/routes/webhooks.js
// -----------------------------------------------------------------------------
// Inbound webhook routes (/api/webhooks). Mounted BEFORE express.json() so
// Razorpay receives the raw request buffer for HMAC signature verification.
// -----------------------------------------------------------------------------
import express, { Router } from 'express';
import { razorpayWebhook, shiprocketWebhook } from '../controllers/webhooks.controller.js';

const router = Router();
const raw = express.raw({ type: 'application/json', limit: '200kb' });

router.post('/razorpay', raw, razorpayWebhook);
router.post('/shiprocket', express.json({ limit: '200kb' }), shiprocketWebhook);

export default router;
