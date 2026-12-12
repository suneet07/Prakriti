// server/src/routes/admin/customers.js
// -----------------------------------------------------------------------------
// Admin customer CRM routes (/api/admin/customers).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { listCustomers, exportCustomersCsv, getCustomer } from '../../controllers/admin/customers.controller.js';

const router = Router();
router.get('/', can('customers.view'), listCustomers);
router.get('/export.csv', can('customers.view'), exportCustomersCsv);
router.get('/:id', can('customers.view'), getCustomer);

export default router;
