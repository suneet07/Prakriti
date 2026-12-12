// server/src/routes/site.js
// -----------------------------------------------------------------------------
// Public storefront content & SEO routes (/api/site, /robots.txt, /sitemap.xml).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { rateLimit } from '../middleware/rateLimit.js';
import {
  clearSiteCache,
  fetchGoogleReviews,
  getSiteBundle,
  getCmsPage,
  listBlogPosts,
  getBlogPost,
  getGoogleReviews,
  validateCoupon,
  submitQuotation,
  getRobotsTxt,
  getSitemapXml,
} from '../controllers/site.controller.js';

export { clearSiteCache, fetchGoogleReviews };

const router = Router();
router.get('/', getSiteBundle);
router.get('/pages/:slug', getCmsPage);
router.get('/blog', listBlogPosts);
router.get('/blog/:slug', getBlogPost);
router.get('/google-reviews', getGoogleReviews);
router.post('/coupon', rateLimit({ windowMs: 10 * 60_000, max: 30 }), validateCoupon);
router.post('/quotation', rateLimit({ windowMs: 10 * 60_000, max: 8 }), submitQuotation);

export const seoFiles = Router();
seoFiles.get('/robots.txt', getRobotsTxt);
seoFiles.get('/sitemap.xml', getSitemapXml);

export default router;
