// server/src/routes/admin/products.js
// -----------------------------------------------------------------------------
// Admin catalogue API.
//   GET    /                 list (?q=&category=&status=&stock=low|out&trash=1&sort=&page=)
//   GET    /:id              one product
//   POST   /                 create
//   PATCH  /:id              update (any subset of fields)
//   PATCH  /:id/quick        { stock?, price?, status? } inline edits from the table
//   DELETE /:id              move to Recycle Bin (soft delete)
//   POST   /:id/restore      bring back from the Recycle Bin
//   POST   /upload           one image (multipart "image") -> { url }
//   GET    /export.csv       all products as CSV
// -----------------------------------------------------------------------------
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Product } from '../../models/Product.js';
import { Category } from '../../models/Category.js';
import { logActivity } from '../../models/Activity.js';
import { can } from '../../middleware/adminSession.js';
import { paging, listResult, searchRegex, sendCsv } from '../../lib/adminHelpers.js';
import { str, checker } from '../../lib/validate.js';
import { UPLOAD_DIR } from '../../config.js';

const router = Router();

/* "Hand-Painted Vase Duo" -> "hand-painted-vase-duo" */
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 90);

const STATUSES = ['draft', 'active', 'inactive'];
const GST_SLABS = [0, 5, 12, 18, 28];

/* Read + validate the editable fields from a request body. partial = PATCH. */
async function readBody(b, { partial = false, currentId } = {}) {
  const v = checker();
  const out = {};
  const has = (k) => !partial || k in b;
  const list = (val, max, n = 20) => (Array.isArray(val) ? val : String(val || '').split('\n')).map((x) => str(x, max)).filter(Boolean).slice(0, n);
  const num = (val) => (val === '' || val === null || val === undefined ? NaN : Number(val));

  if (has('name')) { out.name = str(b.name, 120); v.need('name', out.name.length >= 3, 'Name needs at least 3 characters.'); }
  if (has('slug') || (!partial && out.name)) {
    out.slug = slugify(b.slug || out.name || '');
    v.need('slug', out.slug.length >= 3, 'Slug needs at least 3 characters.');
    if (out.slug) {
      const clash = await Product.findOne({ slug: out.slug, ...(currentId ? { _id: { $ne: currentId } } : {}) });
      v.need('slug', !clash, 'Another product already uses this slug.');
    }
  }
  if (has('category')) {
    out.category = str(b.category, 60);
    v.need('category', !!(await Category.exists({ slug: out.category })), 'Choose a category.');
  }
  if (has('price')) { out.price = num(b.price); v.need('price', out.price >= 1 && out.price <= 500000, 'Enter a price between ₹1 and ₹5,00,000.'); }
  if (has('originalPrice')) {
    out.originalPrice = b.originalPrice === '' || b.originalPrice == null ? 0 : num(b.originalPrice);
    v.need('originalPrice', out.originalPrice >= 0, 'MRP can not be negative.');
  }
  if (has('stock')) { out.stock = Math.floor(num(b.stock)); v.need('stock', out.stock >= 0 && out.stock <= 100000, 'Stock must be 0 or more.'); }
  if ('lowStockAt' in b) out.lowStockAt = Math.max(0, Math.floor(Number(b.lowStockAt) || 0));
  if ('gstRate' in b) { out.gstRate = Number(b.gstRate); v.need('gstRate', GST_SLABS.includes(out.gstRate), 'Choose a GST slab.'); }
  if ('weight' in b) { out.weight = Number(b.weight) || 0; v.need('weight', out.weight >= 0 && out.weight <= 50, 'Weight must be 0-50 kg.'); }
  if ('status' in b) { out.status = String(b.status); v.need('status', STATUSES.includes(out.status), 'Pick a status.'); }
  for (const k of ['sku', 'badge', 'occasion', 'seoTitle']) if (k in b) out[k] = str(b[k], k === 'seoTitle' ? 70 : 40);
  if ('seoDescription' in b) out.seoDescription = str(b.seoDescription, 170);
  if ('shortDescription' in b) out.shortDescription = str(b.shortDescription, 300);
  if ('description' in b) out.description = str(b.description, 5000);
  if ('features' in b) out.features = list(b.features, 120, 10);
  if ('tags' in b) out.tags = list(b.tags, 30, 15).map((t) => t.toLowerCase());
  if ('gallery' in b) out.gallery = list(b.gallery, 300, 8);
  if ('img' in b) out.img = str(b.img, 300);
  if ('featured' in b) out.featured = !!b.featured;
  if ('personalization' in b) out.personalization = (Array.isArray(b.personalization) ? b.personalization : []).filter((x) => ['names', 'message'].includes(x));
  if ('rating' in b) out.rating = Math.min(5, Math.max(0, Number(b.rating) || 0));
  if ('reviewCount' in b) out.reviewCount = Math.max(0, Math.floor(Number(b.reviewCount) || 0));
  // A product can be saved as a draft without a photo, but can't go live without one.
  if (!partial && out.status === 'active') v.need('img', !!out.img, 'Add a product photo before making it live.');
  return { v, out };
}

/* Row for the table. */
const row = (p, catNames) => ({
  id: p._id, slug: p.slug, sku: p.sku, name: p.name, img: p.img, category: p.category, categoryName: catNames.get(p.category) || p.category,
  price: p.price, originalPrice: p.originalPrice, stock: p.stock, lowStockAt: p.lowStockAt, status: p.status, featured: p.featured,
  deletedAt: p.deletedAt, updatedAt: p.updatedAt,
});

const catNameMap = async () => new Map((await Category.find()).map((c) => [c.slug, c.name]));

router.get('/', can('products.view'), async (req, res, next) => {
  try {
    const p = paging(req, 25);
    const f = { deletedAt: req.query.trash === '1' ? { $ne: null } : null };
    if (req.query.category) f.category = String(req.query.category);
    if (STATUSES.includes(req.query.status)) f.status = req.query.status;
    if (req.query.stock === 'out') f.stock = 0;
    if (req.query.stock === 'low') f.$expr = { $lte: ['$stock', '$lowStockAt'] };
    const rx = searchRegex(req.query.q);
    if (rx) f.$or = [{ name: rx }, { sku: rx }, { slug: rx }, { tags: rx }];
    const SORTS = { new: { createdAt: -1 }, name: { name: 1 }, price: { price: 1 }, '-price': { price: -1 }, stock: { stock: 1 }, updated: { updatedAt: -1 } };
    const sort = SORTS[req.query.sort] || SORTS.new;
    const [items, total, names] = await Promise.all([Product.find(f).sort(sort).skip(p.skip).limit(p.limit), Product.countDocuments(f), catNameMap()]);
    return res.json(listResult(items.map((x) => row(x, names)), total, p));
  } catch (err) {
    return next(err);
  }
});

router.get('/export.csv', can('products.view'), async (req, res, next) => {
  try {
    const [list, names] = await Promise.all([Product.find({ deletedAt: null }).sort({ name: 1 }), catNameMap()]);
    return sendCsv(res, 'prakritik-products.csv', ['SKU', 'Name', 'Slug', 'Category', 'Price', 'MRP', 'Stock', 'GST %', 'Weight kg', 'Status', 'Featured'],
      list.map((p) => [p.sku, p.name, p.slug, names.get(p.category) || p.category, p.price, p.originalPrice, p.stock, p.gstRate, p.weight, p.status, p.featured ? 'yes' : 'no']));
  } catch (err) {
    return next(err);
  }
});

/* ---------- Image upload ----------
   Saved to server/uploads/products/<random>.<ext>, served at /uploads/products/...
   JPG / PNG / WEBP only, max 3 MB. The file name is random, never the user's. */
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(UPLOAD_DIR, 'products');
      fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => cb(null, `${crypto.randomBytes(10).toString('hex')}${{ 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[file.mimetype]}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
});

router.post('/upload', can('products.update'), (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image must be 3 MB or smaller.' });
    if (err) return next(err);
    if (!req.file) return res.status(400).json({ error: 'Choose a JPG, PNG or WEBP image.' });
    return res.status(201).json({ url: `/uploads/products/${req.file.filename}` });
  });
});

router.get('/:id', can('products.view'), async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    return res.json({ product: p.toObject() });
  } catch (err) {
    return next(err);
  }
});

router.post('/', can('products.create'), async (req, res, next) => {
  try {
    const { v, out } = await readBody(req.body ?? {});
    if (!v.ok) return v.fail(res);
    const last = await Product.findOne({ id: { $ne: null } }).sort({ id: -1 });
    const p = await Product.create({ ...out, id: (last?.id || 0) + 1, status: out.status || 'draft' });
    await logActivity(req, 'product.create', p.slug, `Added product "${p.name}"`);
    return res.status(201).json({ product: p.toObject() });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', can('products.update'), async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    const { v, out } = await readBody(req.body ?? {}, { partial: true, currentId: p._id });
    if (out.status === 'active') v.need('img', !!(out.img ?? p.img), 'Add a photo before making the product live.');
    if (!v.ok) return v.fail(res);
    const priceMsg = out.price !== undefined && out.price !== p.price ? ` (price ₹${p.price} → ₹${out.price})` : '';
    Object.assign(p, out);
    await p.save();
    await logActivity(req, 'product.update', p.slug, `Edited "${p.name}"${priceMsg}`);
    return res.json({ product: p.toObject() });
  } catch (err) {
    return next(err);
  }
});

/* Inline table edits: stock / price / status / featured in one tiny call. */
router.patch('/:id/quick', can('products.update'), async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    const b = req.body ?? {};
    const pick = {};
    for (const k of ['stock', 'price', 'status', 'featured']) if (k in b) pick[k] = b[k];
    const { v, out } = await readBody(pick, { partial: true, currentId: p._id });
    if (out.status === 'active') v.need('img', !!p.img, 'Add a photo before making the product live.');
    if (!v.ok) return v.fail(res);
    const what = Object.entries(out).map(([k, val]) => `${k} ${p[k]} → ${val}`).join(', ');
    Object.assign(p, out);
    await p.save();
    await logActivity(req, 'product.quick', p.slug, `"${p.name}": ${what}`);
    return res.json({ product: row(p, await catNameMap()) });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', can('products.delete'), async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    p.deletedAt = new Date();
    await p.save();
    await logActivity(req, 'product.delete', p.slug, `Moved "${p.name}" to the Recycle Bin`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/restore', can('products.delete'), async (req, res, next) => {
  try {
    const p = await Product.findById(req.params.id).catch(() => null);
    if (!p) return res.status(404).json({ error: 'Product not found' });
    p.deletedAt = null;
    await p.save();
    await logActivity(req, 'product.restore', p.slug, `Restored "${p.name}"`);
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
