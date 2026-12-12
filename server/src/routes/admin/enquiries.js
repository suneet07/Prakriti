// server/src/routes/admin/enquiries.js
// -----------------------------------------------------------------------------
// Admin enquiries routes (/api/admin/enquiries).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import {
  listQuotes, updateQuote, deleteQuote,
  listMessages, updateMessage, deleteMessage,
} from '../../controllers/admin/enquiries.controller.js';

const router = Router();
router.get('/quotes', can('enquiries.view'), listQuotes);
router.patch('/quotes/:id', can('enquiries.update'), updateQuote);
router.delete('/quotes/:id', can('enquiries.delete'), deleteQuote);
router.get('/messages', can('enquiries.view'), listMessages);
router.patch('/messages/:id', can('enquiries.update'), updateMessage);
router.delete('/messages/:id', can('enquiries.delete'), deleteMessage);

export default router;
