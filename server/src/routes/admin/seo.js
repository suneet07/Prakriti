// server/src/routes/admin/seo.js
// -----------------------------------------------------------------------------
// Admin SEO routes (/api/admin/seo).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  getSeoDashboard,
  listSeoPages,
  updateSeoPage,
  getSeoHealth,
  runSeoHealthScan,
} from '../../controllers/admin/seo.controller.js';

const router = Router();
router.get('/dashboard', can('seo.view'), getSeoDashboard);
router.get('/pages', can('seo.view'), listSeoPages);
router.patch('/pages/:id', can('seo.manage'), updateSeoPage);
router.get('/health', can('seo.view'), getSeoHealth);
router.post('/health/scan', can('seo.manage'), runSeoHealthScan);

export default router;
