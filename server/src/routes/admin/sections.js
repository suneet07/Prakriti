// server/src/routes/admin/sections.js
// -----------------------------------------------------------------------------
// The simple admin sections, each built with lib/crud.js:
//
//   /api/admin/attributes        Catalog > Attributes & Variations
//   /api/admin/coupons           Marketing > Coupons & Discounts
//   /api/admin/quotations        Orders > RFQ Quotations   (+ POST /:id/notes)
//   /api/admin/banners           Storefront > Home Banners
//   /api/admin/menus             Storefront > Menus        (?location=)
//   /api/admin/pages             Storefront > CMS / Policy Pages
//   /api/admin/blog/posts        Storefront > Blog Posts   (?category=)
//   /api/admin/blog/categories   Storefront > Blog Categories
//   /api/admin/partners          Storefront > Brands / Partners
//   /api/admin/team              Storefront > Team Members
//
// Each "read" function below is the whitelist of what the panel may change.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { crudRouter, txt, num, int, bool, oneOf, dateOrNull, safeUrl, list } from '../../lib/crud.js';
import { Attribute, Coupon, Quotation, Banner, MenuItem, MENU_LOCATIONS, CmsPage, BlogPost, BlogCategory, Partner, TeamMember } from '../../models/content.js';
import { Product } from '../../models/Product.js';
import { cleanSeo } from '../../../../src/lib/seo.js';
import { cleanHtml } from '../../lib/html.js';
import { can } from '../../middleware/adminSession.js';
import { logActivity } from '../../models/Activity.js';
import { slugify } from './products.js';
import { clearSiteCache } from '../site.js';

const perms = (m, view = 'view', manage = 'manage') => ({ view: `${m}.${view}`, create: `${m}.${manage}`, update: `${m}.${manage}`, delete: `${m}.${manage}` });
const need = (cond, error) => (cond ? null : error);
const after = async () => clearSiteCache(); // storefront content changed: drop the public cache

/* Slug: from the given slug or the title, unique within the model. */
async function uniqueSlug(model, wanted, currentId) {
  const base = slugify(wanted) || 'item';
  let slug = base;
  for (let i = 2; await model.exists({ slug, ...(currentId ? { _id: { $ne: currentId } } : {}) }); i++) slug = `${base}-${i}`;
  return slug;
}

/* ---------- Attributes ---------- */
export const attributes = crudRouter({
  model: Attribute, name: 'attribute', perms: perms('attributes'), search: ['name', 'slug'], sort: { sortOrder: 1, name: 1 },
  async read(b, cur) {
    const name = txt(b.name, 60);
    const err = need(name.length >= 2, 'Name needs at least 2 characters.');
    if (err) return { error: err };
    const seen = new Set();
    const values = (Array.isArray(b.values) ? b.values : []).slice(0, 200).map((v) => {
      const label = txt(v?.label, 60);
      return { label, slug: slugify(v?.slug || label), color: /^#[0-9a-f]{3,8}$/i.test(v?.color || '') ? v.color : '' };
    }).filter((v) => v.label && v.slug && !seen.has(v.slug) && seen.add(v.slug));
    return { data: { name, slug: await uniqueSlug(Attribute, b.slug || name, cur?._id), type: oneOf(b.type, ['color', 'option'], 'option'), status: oneOf(b.status, ['active', 'inactive'], 'active'), sortOrder: int(b.sortOrder), values } };
  },
});

/* ---------- Coupons ---------- */
export const coupons = crudRouter({
  model: Coupon, name: 'coupon', perms: perms('coupons'), search: ['code', 'description'],
  label: (c) => c.code,
  async read(b) {
    const code = txt(b.code, 30).toUpperCase().replace(/\s+/g, '');
    const type = oneOf(b.type, ['fixed', 'percent'], 'percent');
    const value = num(b.value, 0, type === 'percent' ? 100 : 1e7);
    const validFrom = dateOrNull(b.validFrom);
    const validUntil = dateOrNull(b.validUntil);
    const error = need(/^[A-Z0-9_-]{3,30}$/.test(code), 'Code: 3 to 30 letters, numbers, - or _.')
      || need(value > 0, 'Value must be more than 0.')
      || need(!validFrom || !validUntil || validFrom < validUntil, '"Valid until" must be after "Valid from".');
    if (error) return { error };
    return { data: { code, type, value, description: txt(b.description, 200), minOrder: num(b.minOrder), maxDiscount: num(b.maxDiscount), maxUses: int(b.maxUses), perCustomer: int(b.perCustomer), validFrom, validUntil, active: b.active === undefined ? true : bool(b.active) } };
  },
});

/* ---------- RFQ quotations ---------- */
const quotationRouter = crudRouter({
  model: Quotation, name: 'quotation', perms: { view: 'quotations.view', create: 'quotations.update', update: 'quotations.update', delete: 'quotations.delete' },
  search: ['number', 'name', 'email', 'phone', 'company', 'product.name', 'location'],
  label: (q) => q.number,
  async read(b) {
    return { data: { status: oneOf(b.status, ['pending', 'contacted', 'quoted', 'closed'], 'pending'), quotedPrice: num(b.quotedPrice) } };
  },
});
quotationRouter.post('/:id/notes', can('quotations.update'), async (req, res, next) => {
  try {
    const q = await Quotation.findOne({ _id: req.params.id, deletedAt: null }).catch(() => null);
    if (!q) return res.status(404).json({ error: 'Quote request not found.' });
    const text = txt(req.body?.text, 1000);
    if (!text) return res.status(400).json({ error: 'Write a note first.' });
    q.notes.push({ text, by: req.staff.name });
    await q.save();
    await logActivity(req, 'quotation.note', String(q._id), `Note on ${q.number}`);
    return res.json({ item: { id: q._id, ...q.toObject(), _id: undefined } });
  } catch (err) { return next(err); }
});
export const quotations = quotationRouter;

/* ---------- Banners ---------- */
export const banners = crudRouter({
  model: Banner, name: 'banner', perms: perms('content'), search: ['title', 'kicker', 'eyebrow', 'offerTitle'], sort: { sortOrder: 1, createdAt: -1 }, after,
  async read(b) {
    const product = txt(b.product, 100);
    if (product && !(await Product.exists({ slug: product }))) return { error: 'The linked product no longer exists.' };
    if (!txt(b.title) && !product) return { error: 'Give the banner a main title, or link a product.' };
    return { data: {
      status: oneOf(b.status, ['active', 'inactive'], 'active'), sortOrder: int(b.sortOrder), product,
      eyebrow: txt(b.eyebrow, 80), kicker: txt(b.kicker, 80), title: txt(b.title, 140), description: txt(b.description, 400),
      offerTitle: txt(b.offerTitle, 80), offerPrice: num(b.offerPrice), seasonYear: txt(b.seasonYear, 12), seasonText: txt(b.seasonText, 60),
      primaryText: txt(b.primaryText, 40), primaryUrl: safeUrl(b.primaryUrl), secondaryText: txt(b.secondaryText, 40), secondaryUrl: safeUrl(b.secondaryUrl),
      theme: /^#[0-9a-f]{3,8}$/i.test(b.theme || '') ? b.theme : '#1f3d2c',
      image: safeUrl(b.image), imageAlt: txt(b.imageAlt, 160), video: safeUrl(b.video),
      startsAt: dateOrNull(b.startsAt), endsAt: dateOrNull(b.endsAt),
    } };
  },
});

/* ---------- Menus ---------- */
export const menus = crudRouter({
  model: MenuItem, name: 'menu link', perms: perms('content'), search: ['title', 'url'], sort: { location: 1, sortOrder: 1 }, after,
  filter: (req) => (req.query.location && MENU_LOCATIONS[req.query.location] ? { location: req.query.location } : {}),
  async read(b) {
    const title = txt(b.title, 60);
    const url = safeUrl(b.url, 300);
    const error = need(title.length >= 1, 'Give the link a title.') || need(!!url, 'Link must start with / (a page on this site) or https://') || need(!!MENU_LOCATIONS[b.location], 'Choose where the link goes.');
    if (error) return { error };
    return { data: { title, url, location: b.location, sortOrder: int(b.sortOrder), newTab: bool(b.newTab), status: oneOf(b.status, ['active', 'inactive'], 'active') } };
  },
});

/* ---------- CMS pages ---------- */
export const pages = crudRouter({
  model: CmsPage, name: 'page', perms: perms('content'), search: ['title', 'slug'], sort: { sortOrder: 1, title: 1 }, after,
  async read(b, cur) {
    const title = txt(b.title, 120);
    if (title.length < 2) return { error: 'Give the page a title.' };
    return { data: { title, slug: await uniqueSlug(CmsPage, b.slug || title, cur?._id), intro: txt(b.intro, 500), content: cleanHtml(b.content), status: oneOf(b.status, ['active', 'inactive', 'draft'], 'active'), sortOrder: int(b.sortOrder), seo: cleanSeo(b.seo) } };
  },
});

/* ---------- Blog ---------- */
export const blogPosts = crudRouter({
  model: BlogPost, name: 'blog post', perms: perms('blog'), search: ['title', 'slug', 'tags', 'excerpt'], sort: { createdAt: -1 }, after,
  filter: (req) => (req.query.category ? { categories: String(req.query.category) } : {}),
  async read(b, cur, req) {
    const title = txt(b.title, 160);
    if (title.length < 3) return { error: 'Give the post a title.' };
    const status = oneOf(b.status, ['draft', 'published', 'archived'], 'draft');
    let publishedAt = dateOrNull(b.publishedAt);
    if (status === 'published' && !publishedAt) publishedAt = new Date(); // publishing now
    return { data: {
      title, slug: await uniqueSlug(BlogPost, b.slug || title, cur?._id), excerpt: txt(b.excerpt, 400), content: cleanHtml(b.content),
      status, publishedAt, categories: list(b.categories, 10, 80).map(slugify), tags: list(b.tags, 30, 40),
      image: safeUrl(b.image), imageAlt: txt(b.imageAlt, 160), author: txt(b.author, 80) || cur?.author || req.staff.name, seo: cleanSeo(b.seo),
    } };
  },
});
export const blogCategories = crudRouter({
  model: BlogCategory, name: 'blog category', perms: perms('blog'), search: ['name', 'slug'], sort: { sortOrder: 1, name: 1 }, after,
  async read(b, cur) {
    const name = txt(b.name, 60);
    if (name.length < 2) return { error: 'Name needs at least 2 characters.' };
    return { data: { name, slug: await uniqueSlug(BlogCategory, b.slug || name, cur?._id), description: txt(b.description, 300), status: oneOf(b.status, ['active', 'inactive'], 'active'), sortOrder: int(b.sortOrder), seo: cleanSeo(b.seo) } };
  },
});

/* ---------- Partners / team ---------- */
export const partners = crudRouter({
  model: Partner, name: 'partner', perms: perms('content'), search: ['name', 'url'], sort: { sortOrder: 1, name: 1 }, after,
  async read(b) {
    const name = txt(b.name, 80);
    if (name.length < 2) return { error: 'Give the partner a name.' };
    return { data: { name, url: safeUrl(b.url), logo: safeUrl(b.logo), sortOrder: int(b.sortOrder), status: oneOf(b.status, ['active', 'inactive'], 'active') } };
  },
});
export const team = crudRouter({
  model: TeamMember, name: 'team member', perms: perms('content'), search: ['name', 'role'], sort: { sortOrder: 1, name: 1 }, after,
  async read(b) {
    const name = txt(b.name, 80);
    if (name.length < 2) return { error: 'Give the person a name.' };
    return { data: { name, role: txt(b.role, 80), bio: txt(b.bio, 800), image: safeUrl(b.image), sortOrder: int(b.sortOrder), status: oneOf(b.status, ['active', 'inactive'], 'active') } };
  },
});

/* Menu locations for the panel's dropdown. */
export const menuMeta = Router();
menuMeta.get('/', can('content.view'), (req, res) => res.json({ locations: MENU_LOCATIONS }));
