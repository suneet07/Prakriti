// server/src/routes/admin/categories.js
// -----------------------------------------------------------------------------
//   GET    /          all categories with product counts
//   POST   /          { name, slug?, description?, active?, sortOrder? }
//   PATCH  /:id       update
//   DELETE /:id       delete (only when no product uses it)
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Category } from '../../models/Category.js';
import { Product } from '../../models/Product.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { str } from '../../lib/validate.js';
import { slugify } from './products.js';
import { cleanSeo } from '../../../../src/lib/seo.js';

const router = Router();

const pub = (c, count = 0) => ({ id: c._id, slug: c.slug, name: c.name, description: c.description, active: c.active, sortOrder: c.sortOrder, image: c.image || '', seo: c.seo || {}, count });

router.get('/', can('categories.view'), async (req, res, next) => {
  try {
    const [cats, counts] = await Promise.all([
      Category.find().sort({ sortOrder: 1, name: 1 }),
      Product.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
    ]);
    const n = new Map(counts.map((c) => [c._id, c.n]));
    return res.json({ items: cats.map((c) => pub(c, n.get(c.slug) || 0)) });
  } catch (err) {
    return next(err);
  }
});

/* Shared validation for create / update. */
async function read(b, currentId) {
  const name = str(b.name, 60);
  const slug = slugify(b.slug || name);
  if (name.length < 2) return { error: 'Name needs at least 2 characters.' };
  if (slug.length < 2) return { error: 'Slug needs at least 2 characters.' };
  if (await Category.findOne({ slug, ...(currentId ? { _id: { $ne: currentId } } : {}) })) return { error: 'Another category already uses this slug.' };
  return { data: { name, slug, description: str(b.description, 300), active: b.active !== false, sortOrder: Math.floor(Number(b.sortOrder) || 0), image: str(b.image, 300), seo: cleanSeo(b.seo) } };
}

router.post('/', can('categories.create'), async (req, res, next) => {
  try {
    const { error, data } = await read(req.body ?? {});
    if (error) return res.status(400).json({ error });
    const c = await Category.create(data);
    await logActivity(req, 'category.create', c.slug, `Added category "${c.name}"`);
    return res.status(201).json({ category: pub(c) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', can('categories.update'), async (req, res, next) => {
  try {
    const c = await Category.findById(req.params.id).catch(() => null);
    if (!c) return res.status(404).json({ error: 'Category not found' });
    const { error, data } = await read({ ...c.toObject(), ...req.body }, c._id);
    if (error) return res.status(400).json({ error });
    const oldSlug = c.slug;
    Object.assign(c, data);
    await c.save();
    // Slug changed: move its products along so none are orphaned.
    if (oldSlug !== c.slug) await Product.updateMany({ category: oldSlug }, { $set: { category: c.slug } });
    await logActivity(req, 'category.update', c.slug, `Edited category "${c.name}"`);
    return res.json({ category: pub(c) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', can('categories.delete'), async (req, res, next) => {
  try {
    const c = await Category.findById(req.params.id).catch(() => null);
    if (!c) return res.status(404).json({ error: 'Category not found' });
    const used = await Product.countDocuments({ category: c.slug, deletedAt: null });
    if (used) return res.status(400).json({ error: `${used} product${used > 1 ? 's use' : ' uses'} this category. Move them first.` });
    await c.deleteOne();
    await logActivity(req, 'category.delete', c.slug, `Deleted category "${c.name}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
