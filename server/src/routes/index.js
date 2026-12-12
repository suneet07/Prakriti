// server/src/routes/index.js
// -----------------------------------------------------------------------------
// Central API router mounting every public storefront route group and the
// /admin sub-router. Mounted at /api in server/src/index.js.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import authRoutes from './auth.js';
import orderRoutes from './orders.js';
import quoteRoutes from './quotes.js';
import contactRoutes from './contact.js';
import reviewRoutes from './reviews.js';
import catalogRoutes from './catalog.js';
import siteRoutes from './site.js';
import adminRoutes from './admin/index.js';

const router = Router();
router.use('/auth', authRoutes);
router.use('/orders', orderRoutes);
router.use('/quotes', quoteRoutes);
router.use('/contact', contactRoutes);
router.use('/reviews', reviewRoutes);
router.use('/catalog', catalogRoutes);
router.use('/site', siteRoutes);
router.use('/admin', adminRoutes);

export default router;
