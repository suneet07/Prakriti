// server/src/routes/admin/categories.js
// -----------------------------------------------------------------------------
// Admin category routes (/api/admin/categories).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listCategories, createCategory, updateCategory, deleteCategory } from '../../controllers/admin/categories.controller.js';

const router = Router();
router.get('/', can('categories.view'), listCategories);
router.post('/', can('categories.create'), createCategory);
router.patch('/:id', can('categories.update'), updateCategory);
router.delete('/:id', can('categories.delete'), deleteCategory);

export default router;
