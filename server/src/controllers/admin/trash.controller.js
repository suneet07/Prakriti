// server/src/controllers/admin/trash.controller.js
// -----------------------------------------------------------------------------
// Admin Recycle Bin handlers (/api/admin/trash).
// -----------------------------------------------------------------------------
import { logActivity } from '../../models/Activity.js';
import { Product } from '../../models/Product.js';
import { Attribute, Coupon, Quotation, Banner, MenuItem, CmsPage, BlogPost, BlogCategory, Partner, TeamMember } from '../../models/content.js';
import { clearSiteCache } from '../site.controller.js';

export const TRASH_TYPES = {
  products: { model: Product, label: 'Products', name: (d) => d.name, sub: (d) => d.sku || d.slug },
  quotations: { model: Quotation, label: 'RFQ quotations', name: (d) => d.number, sub: (d) => `${d.name} · ${d.product?.name || ''}` },
  coupons: { model: Coupon, label: 'Coupons', name: (d) => d.code, sub: (d) => (d.type === 'percent' ? `${d.value}% off` : `₹${d.value} off`) },
  attributes: { model: Attribute, label: 'Attributes', name: (d) => d.name, sub: (d) => `${d.values.length} values` },
  banners: { model: Banner, label: 'Banners', name: (d) => d.title || d.offerTitle || 'Banner', sub: (d) => d.kicker },
  menus: { model: MenuItem, label: 'Menu links', name: (d) => d.title, sub: (d) => `${d.location} · ${d.url}` },
  pages: { model: CmsPage, label: 'CMS pages', name: (d) => d.title, sub: (d) => `/${d.slug}` },
  blogPosts: { model: BlogPost, label: 'Blog posts', name: (d) => d.title, sub: (d) => d.status },
  blogCategories: { model: BlogCategory, label: 'Blog categories', name: (d) => d.name, sub: (d) => d.slug },
  partners: { model: Partner, label: 'Partners', name: (d) => d.name, sub: (d) => d.url },
  team: { model: TeamMember, label: 'Team members', name: (d) => d.name, sub: (d) => d.role },
};

export async function listTrash(req, res, next) {
  try {
    const counts = {};
    await Promise.all(Object.entries(TRASH_TYPES).map(async ([k, t]) => { counts[k] = await t.model.countDocuments({ deletedAt: { $ne: null } }); }));
    const type = TRASH_TYPES[req.query.type] ? req.query.type : Object.keys(counts).find((k) => counts[k]) || 'products';
    const t = TRASH_TYPES[type];
    const docs = await t.model.find({ deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).limit(200);
    return res.json({
      types: Object.fromEntries(Object.entries(TRASH_TYPES).map(([k, x]) => [k, { label: x.label, count: counts[k] }])),
      total: Object.values(counts).reduce((a, b) => a + b, 0),
      type,
      items: docs.map((d) => ({ id: String(d._id), name: t.name(d), sub: t.sub(d) || '', deletedAt: d.deletedAt })),
      canPurge: req.permissions.has('trash.purge'),
    });
  } catch (err) {
    return next(err);
  }
}

export async function restoreTrashItem(req, res, next) {
  try {
    const t = TRASH_TYPES[req.params.type];
    if (!t) return res.status(404).json({ error: 'Unknown type.' });
    const d = await t.model.findOne({ _id: req.params.id, deletedAt: { $ne: null } }).catch(() => null);
    if (!d) return res.status(404).json({ error: 'Item not found in the recycle bin.' });
    d.deletedAt = null;
    await d.save();
    clearSiteCache();
    await logActivity(req, 'trash.restore', String(d._id), `Restored ${t.label.toLowerCase().replace(/s$/, '')} "${t.name(d)}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function purgeTrashItem(req, res, next) {
  try {
    const t = TRASH_TYPES[req.params.type];
    if (!t) return res.status(404).json({ error: 'Unknown type.' });
    const d = await t.model.findOne({ _id: req.params.id, deletedAt: { $ne: null } }).catch(() => null);
    if (!d) return res.status(404).json({ error: 'Item not found in the recycle bin.' });
    await d.deleteOne();
    await logActivity(req, 'trash.purge', String(d._id), `Permanently deleted ${t.label.toLowerCase().replace(/s$/, '')} "${t.name(d)}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
}

export async function emptyTrashType(req, res, next) {
  try {
    const t = TRASH_TYPES[req.params.type];
    if (!t) return res.status(404).json({ error: 'Unknown type.' });
    const r = await t.model.deleteMany({ deletedAt: { $ne: null } });
    await logActivity(req, 'trash.purge', req.params.type, `Emptied the recycle bin of ${t.label.toLowerCase()} (${r.deletedCount})`);
    return res.json({ ok: true, deleted: r.deletedCount });
  } catch (err) {
    return next(err);
  }
}
