// server/src/controllers/site.controller.js
// -----------------------------------------------------------------------------
// Public storefront content & SEO handlers (/api/site/*, /robots.txt, /sitemap.xml):
//   getSiteBundle     GET  /api/site
//   getCmsPage        GET  /api/site/pages/:slug
//   listBlogPosts     GET  /api/site/blog
//   getBlogPost       GET  /api/site/blog/:slug
//   getGoogleReviews  GET  /api/site/google-reviews
//   validateCoupon    POST /api/site/coupon
//   submitQuotation   POST /api/site/quotation
//   getRobotsTxt      GET  /robots.txt
//   getSitemapXml     GET  /sitemap.xml
// -----------------------------------------------------------------------------
import { getSettings, getInternal, setInternal } from '../models/Setting.js';
import { MenuItem, Banner, Partner, TeamMember, SeoPage, CmsPage, BlogPost, BlogCategory, Quotation, notify } from '../models/content.js';
import { Product } from '../models/Product.js';
import { Category } from '../models/Category.js';
import { checkCoupon } from '../services/coupons.js';
import { checker, str, cleanPhone, EMAIL_RE, PHONE_RE } from '../lib/validate.js';
import { code } from '../lib/ids.js';
import { config } from '../config.js';
import { adminAlert } from '../services/mailer.js';

let cache = null;
let cacheAt = 0;
export function clearSiteCache() { cache = null; }

const pub = (d) => { const o = d.toObject({ versionKey: false }); o.id = String(o._id); delete o._id; delete o.deletedAt; return o; };
const postCard = (p) => ({ id: String(p._id), title: p.title, slug: p.slug, excerpt: p.excerpt, image: p.image, imageAlt: p.imageAlt, categories: p.categories, tags: p.tags, author: p.author, publishedAt: p.publishedAt });
const livePost = () => ({ status: 'published', deletedAt: null, publishedAt: { $lte: new Date() } });
const baseUrl = (s, req) => (s.general.siteUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

async function buildBundle() {
  if (cache && Date.now() - cacheAt < 60_000) return cache;
  const s = await getSettings();
  const now = new Date();
  const [menus, banners, partners, team, seoPages] = await Promise.all([
    MenuItem.find({ status: 'active', deletedAt: null }).sort({ location: 1, sortOrder: 1 }),
    Banner.find({ status: 'active', deletedAt: null, $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] }] }).sort({ sortOrder: 1 }),
    Partner.find({ status: 'active', deletedAt: null }).sort({ sortOrder: 1 }),
    TeamMember.find({ status: 'active', deletedAt: null }).sort({ sortOrder: 1 }),
    SeoPage.find(),
  ]);
  const slugs = banners.map((b) => b.product).filter(Boolean);
  const prods = slugs.length ? await Product.find({ slug: { $in: slugs }, deletedAt: null }) : [];
  const bySlug = new Map(prods.map((p) => [p.slug, p]));
  const groupedMenus = {};
  for (const m of menus) (groupedMenus[m.location] ||= []).push({ title: m.title, url: m.url, newTab: m.newTab });

  cache = {
    settings: {
      general: { siteName: s.general.siteName, tagline: s.general.tagline, siteUrl: s.general.siteUrl, whatsapp: s.general.whatsapp },
      contact: s.contact,
      headerFooter: s.headerFooter,
      branding: s.branding,
      currency: s.currency,
      seo: {
        titleSuffix: s.seo.titleSuffix, defaultDescription: s.seo.defaultDescription, defaultOgImage: s.seo.defaultOgImage,
        orgName: s.seo.orgName, orgLogo: s.seo.orgLogo, orgPhone: s.seo.orgPhone, orgEmail: s.seo.orgEmail,
        socialLinks: s.seo.socialLinks.split(/\s+/).filter(Boolean), searchAction: s.seo.searchAction,
        defaultIndex: s.seo.defaultIndex, defaultFollow: s.seo.defaultFollow,
        headCode: s.seo.headCode, bodyCode: s.seo.bodyCode, footerCode: s.seo.footerCode,
      },
      googleReviews: { enabled: s.googleReviews.enabled, title: s.googleReviews.title, subtitle: s.googleReviews.subtitle, reviewLink: s.googleReviews.reviewLink },
    },
    menus: groupedMenus,
    banners: banners.map((b) => {
      const o = pub(b);
      const p = bySlug.get(b.product);
      if (p) o.productInfo = { slug: p.slug, name: p.name, price: p.price, img: p.img };
      return o;
    }),
    partners: partners.map(pub),
    team: team.map(pub),
    seoPages: Object.fromEntries(seoPages.map((p) => [p.path, p.seo])),
  };
  cacheAt = Date.now();
  return cache;
}

export async function getSiteBundle(req, res, next) {
  try {
    res.set('Cache-Control', 'public, max-age=30');
    return res.json(await buildBundle());
  } catch (err) {
    return next(err);
  }
}

export async function getCmsPage(req, res, next) {
  try {
    const p = await CmsPage.findOne({ slug: str(req.params.slug, 100).toLowerCase(), status: 'active', deletedAt: null });
    if (!p) return res.status(404).json({ error: 'Page not found' });
    return res.json({ page: pub(p) });
  } catch (err) {
    return next(err);
  }
}

export async function listBlogPosts(req, res, next) {
  try {
    const q = livePost();
    if (req.query.category) q.categories = str(req.query.category, 80);
    if (req.query.tag) q.tags = str(req.query.tag, 40);
    const page = Math.max(1, Math.floor(Number(req.query.page) || 1));
    const limit = 12;
    const [posts, total, categories] = await Promise.all([
      BlogPost.find(q).sort({ publishedAt: -1 }).skip((page - 1) * limit).limit(limit),
      BlogPost.countDocuments(q),
      BlogCategory.find({ status: 'active', deletedAt: null }).sort({ sortOrder: 1, name: 1 }),
    ]);
    return res.json({
      posts: posts.map(postCard),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      categories: categories.map((c) => ({ slug: c.slug, name: c.name, description: c.description })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getBlogPost(req, res, next) {
  try {
    const p = await BlogPost.findOne({ ...livePost(), slug: str(req.params.slug, 120).toLowerCase() });
    if (!p) return res.status(404).json({ error: 'Post not found' });
    const related = await BlogPost.find({ ...livePost(), _id: { $ne: p._id }, categories: { $in: p.categories } }).sort({ publishedAt: -1 }).limit(3);
    return res.json({ post: { ...postCard(p), content: p.content, seo: p.seo }, related: related.map(postCard) });
  } catch (err) {
    return next(err);
  }
}

export async function fetchGoogleReviews(s) {
  const key = config.googlePlacesKey;
  if (!key) throw new Error('No Google Places API key set (Admin > Google Reviews).');
  let placeId = s.placeId;
  if (!placeId && s.query) {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'places.id' },
      body: JSON.stringify({ textQuery: s.query, languageCode: s.language, regionCode: s.region }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message || `Google said ${r.status}`);
    placeId = j.places?.[0]?.id;
  }
  if (!placeId) throw new Error('Set a Place ID or a business search query.');
  const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${s.language}&regionCode=${s.region}`, {
    headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'displayName,rating,userRatingCount,reviews' },
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || `Google said ${r.status}`);
  const reviews = (j.reviews || [])
    .filter((v) => (v.rating || 0) >= s.minRating)
    .slice(0, s.limit)
    .map((v) => ({ author: v.authorAttribution?.displayName || 'Google user', photo: v.authorAttribution?.photoUri || '', rating: v.rating, text: v.text?.text || v.originalText?.text || '', when: v.relativePublishTimeDescription || '' }));
  return { name: j.displayName?.text || '', rating: j.rating ?? null, total: j.userRatingCount || 0, reviews };
}

export async function getGoogleReviews(req, res, next) {
  try {
    const s = (await getSettings()).googleReviews;
    if (!s.enabled) return res.json({ enabled: false, reviews: [] });
    const cached = await getInternal('googleReviews');
    if (cached && Date.now() - cached.at < s.cacheMinutes * 60_000) return res.json({ enabled: true, ...cached.data, title: s.title, subtitle: s.subtitle, reviewLink: s.reviewLink });
    let data = { reviews: [], rating: null, total: 0 };
    try { data = await fetchGoogleReviews(s); await setInternal('googleReviews', { at: Date.now(), data }); } catch (err) {
      console.log('[google-reviews]', err.message);
      if (cached) data = cached.data;
    }
    return res.json({ enabled: true, ...data, title: s.title, subtitle: s.subtitle, reviewLink: s.reviewLink });
  } catch (err) {
    return next(err);
  }
}

export async function validateCoupon(req, res, next) {
  try {
    const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
    const r = await checkCoupon(req.body?.code, subtotal, str(req.body?.email, 120));
    if (r.error) return res.status(400).json({ error: r.error });
    const c = r.coupon;
    return res.json({ code: c.code, discount: r.discount, type: c.type, value: c.value, description: c.description, minOrder: c.minOrder, maxDiscount: c.maxDiscount });
  } catch (err) {
    return next(err);
  }
}

export async function submitQuotation(req, res, next) {
  try {
    const b = req.body ?? {};
    const product = await Product.findOne({ slug: str(b.product, 100), deletedAt: null, status: 'active' });
    const q = {
      name: str(b.name, 80),
      email: str(b.email, 120).toLowerCase(),
      phone: cleanPhone(b.phone).replace(/^\+91/, ''),
      company: str(b.company, 120),
      location: str(b.location, 120),
      message: str(b.message, 2000),
      quantity: Math.max(1, Math.min(100000, Math.floor(Number(b.quantity) || 1))),
    };
    const v = checker();
    v.need('product', !!product, 'This product is no longer available.');
    v.need('name', q.name.length >= 2, 'Please enter your name.');
    v.need('email', EMAIL_RE.test(q.email), 'Please enter a valid email address.');
    v.need('phone', PHONE_RE.test(q.phone), 'Please enter a valid 10-digit mobile number.');
    if (!v.ok) return v.fail(res);
    const doc = await Quotation.create({ ...q, number: code('RFQ'), product: { slug: product.slug, name: product.name, img: product.img } });
    await notify({ type: 'quotation', title: `Quote request ${doc.number}`, body: `${q.name} · ${q.quantity} × ${product.name}`, link: `/admin/quotations?open=${doc._id}`, permission: 'quotations.view' });
    adminAlert(`New quote request ${doc.number}`, [`${q.name} (${q.email}, ${q.phone})`, `${q.quantity} × ${product.name}`, q.message]).catch(() => {});
    return res.status(201).json({ reference: doc.number });
  } catch (err) {
    return next(err);
  }
}

export async function getRobotsTxt(req, res, next) {
  try {
    const s = await getSettings();
    const lines = ['User-agent: *', ...s.seo.robotsDisallow.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((p) => `Disallow: ${p}`), 'Disallow: /api/', '', `Sitemap: ${baseUrl(s, req)}/sitemap.xml`];
    return res.type('text/plain').send(lines.join('\n'));
  } catch (err) {
    return next(err);
  }
}

export async function getSitemapXml(req, res, next) {
  try {
    const s = await getSettings();
    const base = baseUrl(s, req);
    const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const urls = [];
    const add = (p, prio, seo, lastmod, freq = 'weekly') => {
      if (seo?.index === false) return;
      urls.push(`<url><loc>${esc(seo?.canonical || base + p)}</loc>${lastmod ? `<lastmod>${new Date(lastmod).toISOString().slice(0, 10)}</lastmod>` : ''}<changefreq>${seo?.changeFreq || freq}</changefreq><priority>${Number(seo?.sitemapPriority || prio).toFixed(1)}</priority></url>`);
    };
    const [seoPages, products, cats, pages, posts] = await Promise.all([
      SeoPage.find(),
      Product.find({ status: 'active', deletedAt: null }),
      Category.find({ active: true }),
      CmsPage.find({ status: 'active', deletedAt: null }),
      BlogPost.find(livePost()),
    ]);
    const fixed = new Map(seoPages.map((p) => [p.path, p]));
    for (const [p, doc] of fixed) add(p, p === '/' ? 1 : s.seo.pagePriority, doc.seo, doc.updatedAt, p === '/' ? 'daily' : 'weekly');
    for (const c of cats) add(`/shop?category=${c.slug}`, s.seo.categoryPriority, c.seo, c.updatedAt);
    for (const p of products) add(`/product/${p.slug}`, s.seo.productPriority, p.seo, p.updatedAt);
    for (const p of pages) if (!fixed.has(`/${p.slug}`)) add(`/${p.slug}`, s.seo.pagePriority, p.seo, p.updatedAt, 'monthly');
    for (const p of posts) add(`/journal/${p.slug}`, s.seo.blogPriority, p.seo, p.updatedAt, 'monthly');
    return res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
  } catch (err) {
    return next(err);
  }
}
