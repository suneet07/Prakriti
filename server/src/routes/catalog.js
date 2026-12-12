// server/src/routes/catalog.js
// -----------------------------------------------------------------------------
// Public storefront catalogue routes (/api/catalog).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { getCatalog } from '../controllers/catalog.controller.js';

const router = Router();
router.get('/', getCatalog);

export default router;
