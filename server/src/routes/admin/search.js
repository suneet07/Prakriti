// server/src/routes/admin/search.js
// -----------------------------------------------------------------------------
// Admin quick-search route (/api/admin/search).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { quickSearch } from '../../controllers/admin/search.controller.js';

const router = Router();
router.get('/', quickSearch);

export default router;
