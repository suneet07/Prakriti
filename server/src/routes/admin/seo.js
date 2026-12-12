// server/src/routes/admin/seo.js
// -----------------------------------------------------------------------------
// Marketing & SEO > SEO Engine.
//
//   GET   /dashboard      readiness score + audit of products, blog posts,
//                         categories, CMS pages and fixed pages: missing
//                         titles / descriptions / alt text, duplicates, noindex
//   GET   /pages          SEO of the fixed storefront pages (/, /shop ...)
//   PATCH /pages/:id      { seo } save one fixed page's SEO
//   GET   /health         last website health scan
//   POST  /health/scan    run a scan now: speed, size, meta tags, schema,
//                         robots.txt, sitemap.xml (+ PageSpeed if a key is set)
//
// Scores come from src/lib/seo.js, the same code the editor uses live.
// SEO Settings (defaults, code snippets) are the "seo" settings group, saved
// through PATCH /api/admin/settings/group/seo.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../../middleware/adminSession.js';
import { Product } from '../../models/Product.js';
import { Category } from '../../models/Category.js';
import { CmsPage, BlogPost, SeoPage } from '../../models/content.js';
import { getSettings, getInternal, setInternal } from '../../models/Setting.js';
import { logActivity } from '../../models/Activity.js';
import { scoreSeo, cleanSeo } from '../../../../src/lib/seo.js';
import { textOf } from '../../lib/html.js';
import { clearSiteCache } from '../site.js';
import { config } from '../../config.js';

const router = Router();

const avg = (xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 100);

router.get('/dashboard', can('seo.view'), async (req, res, next) => {
  try {
    const [products, posts, cats, pages, fixed] = await Promise.all([
      Product.find({ status: 'active', deletedAt: null }),
      BlogPost.find({ status: 'published', deletedAt: null }),
      Category.find({ active: true }),
      CmsPage.find({ status: 'active', deletedAt: null }),
      SeoPage.find(),
    ]);

    // One row per page-like thing: { kind, id, name, editPath, seo, score, issues }
    const rows = [];
    const add = (kind, d, name, editPath, seo, fallback, img) => {
      const r = scoreSeo(seo || {}, fallback);
      rows.push({ kind, id: String(d._id), name, editPath, seo: seo || {}, title: r.title, description: r.description, score: r.score, issues: r.checks.filter((c) => !c.ok).map((c) => c.label), img, hasExplicitTitle: !!seo?.title, hasExplicitDesc: !!seo?.description });
    };
    for (const p of products) add('product', p, p.name, `/admin/products/${p._id}`, { ...(p.seo?.toObject?.() || {}), title: p.seo?.title || p.seoTitle, description: p.seo?.description || p.seoDescription }, { title: '', description: '', image: p.img }, { url: p.img, alt: p.imageAlt });
    for (const b of posts) add('blog', b, b.title, `/admin/blog/${b._id}`, b.seo?.toObject?.(), { title: '', description: '', image: b.image }, b.image ? { url: b.image, alt: b.imageAlt } : null);
    for (const c of cats) add('category', c, c.name, '/admin/categories', c.seo?.toObject?.(), { title: '', description: c.description }, null);
    for (const p of pages) add('page', p, p.title, `/admin/pages/${p._id}`, p.seo?.toObject?.(), { title: '', description: p.intro || textOf(p.content).slice(0, 160) }, null);
    for (const p of fixed) add('fixed', p, p.name, '/admin/seo/pages', p.seo?.toObject?.(), {}, null);

    const by = (k) => rows.filter((r) => r.kind === k);
    const list = (xs) => xs.map((r) => ({ id: r.id, kind: r.kind, name: r.name, editPath: r.editPath }));
    const dupes = (field) => {
      const m = new Map();
      for (const r of rows) { const v = (field === 'canonical' ? r.seo.canonical : r[field])?.trim().toLowerCase(); if (v) m.set(v, [...(m.get(v) || []), r]); }
      return [...m.entries()].filter(([, rs]) => rs.length > 1).map(([value, rs]) => ({ value, items: list(rs) }));
    };
    const missing = (kind, field) => list(by(kind).filter((r) => !(field === 'title' ? r.hasExplicitTitle : r.hasExplicitDesc)));
    const productAvg = avg(by('product').map((r) => r.score));
    const blogAvg = avg(by('blog').map((r) => r.score));
    const issues = {
      productTitles: missing('product', 'title'), productDescriptions: missing('product', 'description'),
      blogTitles: missing('blog', 'title'), blogDescriptions: missing('blog', 'description'),
      imageAlt: list(rows.filter((r) => r.img?.url && !r.img.alt)),
      categoryMeta: list(by('category').filter((r) => !r.hasExplicitTitle || !r.hasExplicitDesc)),
      pageMeta: list(by('page').filter((r) => !r.hasExplicitTitle || !r.hasExplicitDesc)),
      noindex: list(rows.filter((r) => r.seo.index === false)),
      duplicateTitles: dupes('title'), duplicateDescriptions: dupes('description'), duplicateCanonicals: dupes('canonical'),
    };
    const open = Object.values(issues).reduce((n, v) => n + v.length, 0);
    const issueHealth = Math.max(0, 100 - Math.round((open / Math.max(1, rows.length)) * 100));
    const overall = Math.round(productAvg * 0.45 + blogAvg * 0.2 + avg(rows.map((r) => r.score)) * 0.15 + issueHealth * 0.2);
    const audit = (kind) => by(kind).sort((a, b) => a.score - b.score).slice(0, 20).map((r) => ({ id: r.id, name: r.name, editPath: r.editPath, score: r.score, issues: r.issues }));
    return res.json({
      overall, productAvg, blogAvg, issueHealth, openIssues: open,
      counts: { products: products.length, posts: posts.length, categories: cats.length, pages: pages.length, fixed: fixed.length },
      issues, productAudit: audit('product'), blogAudit: audit('blog'), pageAudit: [...audit('page'), ...audit('fixed'), ...audit('category')].sort((a, b) => a.score - b.score).slice(0, 20),
    });
  } catch (err) { return next(err); }
});

/* ---------- Fixed pages ---------- */
router.get('/pages', can('seo.view'), async (req, res, next) => {
  try {
    const pages = await SeoPage.find().sort({ createdAt: 1 });
    return res.json({ items: pages.map((p) => ({ id: String(p._id), path: p.path, name: p.name, seo: p.seo, score: scoreSeo(p.seo || {}, {}).score })) });
  } catch (err) { return next(err); }
});

router.patch('/pages/:id', can('seo.manage'), async (req, res, next) => {
  try {
    const p = await SeoPage.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Page not found.' });
    p.seo = cleanSeo(req.body?.seo);
    await p.save();
    clearSiteCache();
    await logActivity(req, 'seo.page', p.path, `Edited SEO of ${p.name} (${p.path})`);
    return res.json({ item: { id: String(p._id), path: p.path, name: p.name, seo: p.seo, score: scoreSeo(p.seo, {}).score } });
  } catch (err) { return next(err); }
});

/* ---------- Website health ---------- */
router.get('/health', can('seo.view'), async (req, res, next) => {
  try { return res.json({ scan: await getInternal('seoHealth'), pagespeedKey: !!config.pagespeedKey }); } catch (err) { return next(err); }
});

/* The storefront address to scan: settings, else the page the admin is using. */
function siteBase(s, req) {
  if (s.general.siteUrl) return s.general.siteUrl.replace(/\/$/, '');
  try { return new URL(req.get('referer')).origin; } catch { return `${req.protocol}://${req.get('host')}`; }
}

async function timedFetch(url, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  const start = Date.now();
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'User-Agent': 'PrakritikSEOHealth/1.0' } });
    const body = await r.text();
    return { ok: r.ok, status: r.status, ms: Date.now() - start, body, type: r.headers.get('content-type') || '' };
  } finally { clearTimeout(t); }
}

router.post('/health/scan', can('seo.manage'), async (req, res, next) => {
  try {
    const s = await getSettings();
    const base = siteBase(s, req);
    const scan = { at: new Date(), url: base, checks: [], pagespeed: null };
    const check = (ok, label, detail = '') => scan.checks.push({ ok: !!ok, label, detail });
    try {
      const home = await timedFetch(`${base}/`);
      scan.responseMs = home.ms;
      scan.status = home.status;
      scan.htmlKb = Math.round(Buffer.byteLength(home.body) / 102.4) / 10;
      const h = home.body;
      const title = h.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || '';
      check(home.ok, 'Homepage answers', `HTTP ${home.status}`);
      check(home.ms < 800, 'Response time under 800 ms', `${home.ms} ms`);
      check(scan.htmlKb < 200, 'HTML under 200 KB', `${scan.htmlKb} KB`);
      check(title.length >= 10, 'Has a <title>', title || 'missing');
      check(/<meta[^>]+name=["']description["']/i.test(h), 'Has a meta description in the HTML', 'Note: the storefront also sets it in the browser per page');
      check(/<meta[^>]+name=["']viewport["']/i.test(h), 'Mobile viewport tag');
      check(/<html[^>]+lang=/i.test(h), 'Page language (<html lang>)');
      check(/<link[^>]+rel=["']icon["']/i.test(h), 'Favicon');
      check(/og:title|og:image/i.test(h), 'Open Graph tags in the HTML', 'The storefront also sets them per page in the browser');
      check(base.startsWith('https://'), 'Served over HTTPS', base.startsWith('https://') ? '' : 'Use https:// in production');
    } catch (err) {
      check(false, 'Homepage answers', `Could not load ${base}: ${err.message}`);
    }
    try {
      const robots = await timedFetch(`${base}/robots.txt`);
      check(robots.ok && /user-agent/i.test(robots.body), 'robots.txt', robots.ok ? 'Found' : `HTTP ${robots.status}`);
      const sm = await timedFetch(`${base}/sitemap.xml`);
      const n = (sm.body.match(/<url>/g) || []).length;
      check(sm.ok && n > 0, 'sitemap.xml', sm.ok ? `${n} URLs` : `HTTP ${sm.status}`);
    } catch (err) { check(false, 'robots.txt / sitemap.xml', err.message); }

    // Optional: Google PageSpeed Insights (needs a key; can take ~20 s per strategy).
    const target = s.google.pagespeedTarget || base;
    if (config.pagespeedKey && /^https:\/\//.test(target)) {
      scan.pagespeed = {};
      for (const strategy of ['mobile', 'desktop']) {
        try {
          const r = await timedFetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=${encodeURIComponent(target)}&strategy=${strategy}&category=performance&category=seo&key=${config.pagespeedKey}`, 60000);
          const j = JSON.parse(r.body);
          scan.pagespeed[strategy] = { performance: Math.round((j.lighthouseResult?.categories?.performance?.score || 0) * 100), seo: Math.round((j.lighthouseResult?.categories?.seo?.score || 0) * 100), lcp: j.lighthouseResult?.audits?.['largest-contentful-paint']?.displayValue || '' };
        } catch (err) { scan.pagespeed[strategy] = { error: err.message }; }
      }
    }
    const passed = scan.checks.filter((c) => c.ok).length;
    scan.score = Math.round((passed / Math.max(1, scan.checks.length)) * 100);
    await setInternal('seoHealth', scan);
    await logActivity(req, 'seo.health', '', `Ran a website health scan (${scan.score}%)`);
    return res.json({ scan, pagespeedKey: !!config.pagespeedKey });
  } catch (err) { return next(err); }
});

export default router;
