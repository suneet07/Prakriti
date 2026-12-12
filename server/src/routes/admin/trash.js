// server/src/routes/admin/trash.js
// -----------------------------------------------------------------------------
// Admin Recycle Bin routes (/api/admin/trash).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  TRASH_TYPES,
  listTrash,
  restoreTrashItem,
  purgeTrashItem,
  emptyTrashType,
} from '../../controllers/admin/trash.controller.js';

export { TRASH_TYPES };

const router = Router();
router.get('/', can('trash.view'), listTrash);
router.post('/:type/:id/restore', can('trash.restore'), restoreTrashItem);
router.delete('/:type/:id', can('trash.purge'), purgeTrashItem);
router.delete('/:type', can('trash.purge'), emptyTrashType);

export default router;
