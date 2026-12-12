// server/src/routes/admin/settings.js
// -----------------------------------------------------------------------------
// Admin settings, secrets & connection test routes (/api/admin/settings).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  getAllSettings,
  updateSettingsGroup,
  updateSecrets,
  testRazorpay,
  testShiprocket,
  testDelhivery,
  testSmtp,
  testGoogleReviews,
} from '../../controllers/admin/settings.controller.js';

const router = Router();
router.get('/', getAllSettings);
router.patch('/group/:group', updateSettingsGroup);
router.put('/secrets', can('credentials.manage'), updateSecrets);
router.post('/test/razorpay', can('settings.update'), testRazorpay);
router.post('/test/shiprocket', can('settings.update'), testShiprocket);
router.post('/test/delhivery', can('settings.update'), testDelhivery);
router.post('/test/smtp', can('credentials.manage'), testSmtp);
router.post('/test/google-reviews', can('google_reviews.manage'), testGoogleReviews);

export default router;
