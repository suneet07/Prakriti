// server/src/routes/admin/index.js
// -----------------------------------------------------------------------------
// Everything under /api/admin. Order of the middleware matters:
//   1. adminSession()  express-session: reads the admin session cookie
//   2. requireAjax     data-changing calls must come from our AJAX helper
//   3. /auth           sign in / out (no session needed to call /login)
//   4. requireStaff    every other route needs a signed-in, active staff member
//   5. each section    each route inside checks its own permission with can()
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { adminSession, requireAjax, requireStaff } from '../../middleware/adminSession.js';
import authRoutes from './auth.js';
import dashboardRoutes from './dashboard.js';
import orderRoutes from './orders.js';
import productRoutes from './products.js';
import categoryRoutes from './categories.js';
import customerRoutes from './customers.js';
import enquiryRoutes from './enquiries.js';
import reviewRoutes from './reviews.js';
import reportRoutes from './reports.js';
import staffRoutes from './staff.js';
import roleRoutes from './roles.js';
import settingRoutes from './settings.js';
import activityRoutes from './activity.js';
import searchRoutes from './search.js';
import seoRoutes from './seo.js';
import trashRoutes from './trash.js';
import notificationRoutes from './notifications.js';
import uploadRoutes from './uploads.js';
import { attributes, coupons, quotations, banners, menus, menuMeta, pages, blogPosts, blogCategories, partners, team } from './sections.js';

const router = Router();

// Admin answers must never be cached by the browser or a proxy.
router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
router.use(adminSession());
router.use(requireAjax);

router.use('/auth', authRoutes);

router.use(requireStaff);
router.use('/dashboard', dashboardRoutes);
router.use('/orders', orderRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/customers', customerRoutes);
router.use('/enquiries', enquiryRoutes);
router.use('/reviews', reviewRoutes);
router.use('/reports', reportRoutes);
router.use('/staff', staffRoutes);
router.use('/roles', roleRoutes);
router.use('/settings', settingRoutes);
router.use('/activity', activityRoutes);
router.use('/search', searchRoutes);
router.use('/seo', seoRoutes);
router.use('/trash', trashRoutes);
router.use('/notifications', notificationRoutes);
router.use('/uploads', uploadRoutes);
router.use('/attributes', attributes);
router.use('/coupons', coupons);
router.use('/quotations', quotations);
router.use('/banners', banners);
router.use('/menu-locations', menuMeta);
router.use('/menus', menus);
router.use('/pages', pages);
router.use('/blog/posts', blogPosts);
router.use('/blog/categories', blogCategories);
router.use('/partners', partners);
router.use('/team', team);

export default router;
