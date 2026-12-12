// server/src/routes/admin/uploads.js
// -----------------------------------------------------------------------------
// Admin media upload route (/api/admin/uploads).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { uploadMedia } from '../../controllers/admin/uploads.controller.js';

const router = Router();
router.post('/', uploadMedia);

export default router;
