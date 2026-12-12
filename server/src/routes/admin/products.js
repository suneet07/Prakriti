// server/src/routes/admin/products.js
// -----------------------------------------------------------------------------
// Admin product catalogue routes (/api/admin/products).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  slugify,
  listProducts,
  exportProductsCsv,
  exportProductsXlsx,
  downloadProductsTemplate,
  importProductsXlsx,
  uploadProductImage,
  getProduct,
  createProduct,
  updateProduct,
  quickUpdateProduct,
  deleteProduct,
  restoreProduct,
} from '../../controllers/admin/products.controller.js';

export { slugify };

const router = Router();
router.get('/', can('products.view'), listProducts);
router.get('/export.csv', can('products.view'), exportProductsCsv);
router.get('/export.xlsx', can('products.view'), exportProductsXlsx);
router.get('/template.xlsx', can('products.view'), downloadProductsTemplate);
router.post('/import', can('products.update'), importProductsXlsx);
router.post('/upload', can('products.update'), uploadProductImage);
router.get('/:id', can('products.view'), getProduct);
router.post('/', can('products.create'), createProduct);
router.patch('/:id', can('products.update'), updateProduct);
router.patch('/:id/quick', can('products.update'), quickUpdateProduct);
router.delete('/:id', can('products.delete'), deleteProduct);
router.post('/:id/restore', can('products.delete'), restoreProduct);

export default router;
