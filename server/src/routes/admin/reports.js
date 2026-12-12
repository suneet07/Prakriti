// server/src/routes/admin/reports.js
// -----------------------------------------------------------------------------
// Admin reports routes (/api/admin/reports).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { getReport, exportReportCsv } from '../../controllers/admin/reports.controller.js';

const router = Router();
router.get('/', can('reports.view'), getReport);
router.get('/export.csv', can('reports.export'), exportReportCsv);

export default router;
