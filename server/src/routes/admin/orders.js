// server/src/routes/admin/orders.js
// -----------------------------------------------------------------------------
// Admin orders, Razorpay & Shiprocket routes (/api/admin/orders).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  listOrders, exportOrdersCsv, getOrder, updateOrderStatus,
  addOrderNote, updateOrderAddress, markCodPaid,
  getLivePayment, refundOrder,
  createShipment, getCouriers, assignAwb, schedulePickup,
  generateLabel, generateManifest, trackShipment, cancelShipment,
} from '../../controllers/admin/orders.controller.js';

const router = Router();
router.get('/', can('orders.view'), listOrders);
router.get('/export.csv', can('orders.export'), exportOrdersCsv);
router.get('/:id', can('orders.view'), getOrder);
router.patch('/:id/status', can('orders.update_status'), updateOrderStatus);
router.post('/:id/notes', can('orders.update'), addOrderNote);
router.patch('/:id/address', can('orders.update'), updateOrderAddress);
router.post('/:id/mark-paid', can('payments.mark_paid'), markCodPaid);

router.get('/:id/payment', can('payments.view'), getLivePayment);
router.post('/:id/refund', can('payments.refund'), refundOrder);

router.post('/:id/shipment', can('shipping.manage'), createShipment);
router.get('/:id/couriers', can('shipping.manage'), getCouriers);
router.post('/:id/awb', can('shipping.manage'), assignAwb);
router.post('/:id/pickup', can('shipping.manage'), schedulePickup);
router.post('/:id/label', can('shipping.manage'), generateLabel);
router.post('/:id/manifest', can('shipping.manage'), generateManifest);
router.post('/:id/track', can('shipping.view'), trackShipment);
router.post('/:id/shipment/cancel', can('shipping.manage'), cancelShipment);

export default router;
