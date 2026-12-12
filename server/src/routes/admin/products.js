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
import ExcelJS from 'exceljs';
import { cleanSeo } from '../../../../src/lib/seo.js';
import { cleanHtml } from '../../lib/html.js';
import { Attribute } from '../../models/content.js';

const router = Router();

/* "Hand-Painted Vase Duo" -> "hand-painted-vase-duo" */
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-').slice(0, 90);

const STATUSES = ['draft', 'active', 'inactive'];
const GST_SLABS = [0, 3, 5, 12, 18, 28, 40];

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
  if ('description' in b) out.description = cleanHtml(b.description).slice(0, 60000); // rich text from the editor, cleaned
  if ('seo' in b) out.seo = cleanSeo(b.seo);
  if ('imageAlt' in b) out.imageAlt = str(b.imageAlt, 160);
  if ('productType' in b) out.productType = b.productType === 'quotation' ? 'quotation' : 'sell';
  if ('assemblyRequired' in b) out.assemblyRequired = !!b.assemblyRequired;
  if ('extraInfoTitle' in b) out.extraInfoTitle = str(b.extraInfoTitle, 80);
  if ('extraInfo' in b) out.extraInfo = str(b.extraInfo, 2000);
  if ('warrantyMonths' in b) out.warrantyMonths = Math.max(0, Math.min(240, Math.floor(Number(b.warrantyMonths) || 0)));
  if ('care' in b) out.care = str(b.care, 2000);
  if ('shippingInfo' in b) out.shippingInfo = str(b.shippingInfo, 2000);
  // Repeating rows from the editor (blank rows dropped).
  const rows = (val, keys, max = 30, len = 300) => (Array.isArray(val) ? val : []).slice(0, max)
    .map((r) => Object.fromEntries(keys.map((k) => [k, str(r?.[k], len)]))).filter((r) => keys.some((k) => r[k]));
  if ('specs' in b) out.specs = rows(b.specs, ['field', 'value', 'notes']);
  if ('customOptions' in b) out.customOptions = rows(b.customOptions, ['category', 'choices', 'appliesTo']);
  if ('faqs' in b) out.faqs = rows(b.faqs, ['q', 'a'], 30, 1000);
  if ('attributes' in b) {
    // Only attributes and values that exist.
    const defs = new Map((await Attribute.find({ deletedAt: null })).map((a) => [a.slug, new Set(a.values.map((x) => x.slug))]));
    out.attributes = (Array.isArray(b.attributes) ? b.attributes : [])
      .map((a) => ({ attribute: str(a?.attribute, 80), values: (Array.isArray(a?.values) ? a.values : []).map((x) => str(x, 80)).filter((x) => defs.get(str(a?.attribute, 80))?.has(x)) }))
      .filter((a) => defs.has(a.attribute) && a.values.length);
  }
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
  price: p.price, originalPrice: p.originalPrice, stock: p.stock, lowStockAt: p.lowStockAt, status: p.status, featured: p.featured, productType: p.productType || 'sell',
  deletedAt: p.deletedAt, updatedAt: p.updatedAt,
});

const catNameMap = async () => new Map((await Category.find()).map((c) => [c.slug, c.name]));

router.get('/', can('products.view'), async (req, res, next) => {
  try {
    const p = paging(req, 25);
    const f = { deletedAt: req.query.trash === '1' ? { $ne: null } : null };
    if (req.query.category) f.category = String(req.query.category);
    if (STATUSES.includes(req.query.status)) f.status = req.query.status;
    if (['sell', 'quotation'].includes(req.query.type)) f.productType = req.query.type === 'sell' ? { $ne: 'quotation' } : 'quotation';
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

/* ================= Excel import / export =================
   GET  /export.xlsx    every product, one row each (the same columns the import reads)
   GET  /template.xlsx  empty sheet with the columns + one example row + a help sheet
   POST /import         upload a filled-in .xlsx (multipart "file"): rows are matched
                        by SKU (else slug) and UPDATED, or CREATED as drafts when new.
                        Returns a report: created / updated / skipped rows with reasons. */
const EXCEL_COLUMNS = [
  ['sku', 'SKU', 14], ['name', 'Name', 36], ['slug', 'Slug', 30], ['category', 'Category slug', 22], ['price', 'Price', 10],
  ['originalPrice', 'MRP', 10], ['stock', 'Stock', 8], ['lowStockAt', 'Low stock at', 12], ['gstRate', 'GST %', 8], ['weight', 'Weight kg', 10],
  ['status', 'Status (draft/active/inactive)', 14], ['productType', 'Type (sell/quotation)', 14], ['featured', 'Featured (yes/no)', 10],
  ['shortDescription', 'Short description', 40], ['img', 'Image URL', 30], ['tags', 'Tags (comma separated)', 24],
  ['seoTitle', 'SEO title', 30], ['seoDescription', 'SEO description', 40],
];

async function workbook(products) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Prakritik admin';
  const ws = wb.addWorksheet('Products', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = EXCEL_COLUMNS.map(([key, header, width]) => ({ key, header, width }));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3D2C' } };
  for (const p of products) {
    ws.addRow({
      ...Object.fromEntries(EXCEL_COLUMNS.map(([k]) => [k, p[k] ?? ''])),
      featured: p.featured ? 'yes' : 'no', productType: p.productType || 'sell', tags: (p.tags || []).join(', '),
      seoTitle: p.seo?.title || p.seoTitle || '', seoDescription: p.seo?.description || p.seoDescription || '',
    });
  }
  return { wb, ws };
}

async function sendBook(res, wb, name) {
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', `attachment; filename="${name}"`);
  await wb.xlsx.write(res);
  res.end();
}

router.get('/export.xlsx', can('products.view'), async (req, res, next) => {
  try {
    const { wb } = await workbook(await Product.find({ deletedAt: null }).sort({ name: 1 }));
    return sendBook(res, wb, 'prakritik-products.xlsx');
  } catch (err) { return next(err); }
});

router.get('/template.xlsx', can('products.view'), async (req, res, next) => {
  try {
    const cats = await Category.find().sort({ sortOrder: 1 });
    const { wb } = await workbook([{ sku: 'LM-0100', name: 'Handwoven Cotton Stole', slug: '', category: cats[0]?.slug || '', price: 1299, originalPrice: 1599, stock: 20, lowStockAt: 5, gstRate: 12, weight: 0.3, status: 'draft', productType: 'sell', featured: false, shortDescription: 'Soft handloom stole woven by artisans.', img: '', tags: ['handloom', 'gift'] }]);
    const help = wb.addWorksheet('How to fill');
    help.columns = [{ header: 'Column', key: 'c', width: 28 }, { header: 'What to write', key: 'w', width: 90 }];
    [
      ['SKU', 'Your product code. Rows are matched by SKU (else by slug): a match is UPDATED, a new one is CREATED as a draft.'],
      ['Name', 'Required for new products (3+ characters).'],
      ['Slug', 'Optional. Made from the name when empty.'],
      ['Category slug', `One of: ${cats.map((c) => c.slug).join(', ')}`],
      ['Price / MRP', 'Rupees, GST included. MRP is the struck-through price (0 = none).'],
      ['GST %', '0, 3, 5, 12, 18, 28 or 40'],
      ['Status', 'draft, active or inactive. A product needs an image URL to be active.'],
      ['Type', 'sell (cart) or quotation (Request a quote button).'],
      ['Leave a cell empty', 'to keep the current value when updating.'],
    ].forEach(([c, w]) => help.addRow({ c, w }));
    help.getRow(1).font = { bold: true };
    return sendBook(res, wb, 'prakritik-products-template.xlsx');
  } catch (err) { return next(err); }
});

const xlsxUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 }, fileFilter: (req, f, cb) => cb(null, /\.xlsx$/i.test(f.originalname)) });

router.post('/import', can('products.update'), (req, res, next) => {
  xlsxUpload.single('file')(req, res, async (err) => {
    try {
      if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'The file must be 5 MB or smaller.' });
      if (err) return next(err);
      if (!req.file) return res.status(400).json({ error: 'Choose an .xlsx file (download the template first).' });
      if (!req.permissions.has('products.create')) return res.status(403).json({ error: 'You need permission to add products to import.' });
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(req.file.buffer);
      const ws = wb.getWorksheet('Products') || wb.worksheets[0];
      if (!ws) return res.status(400).json({ error: 'The file has no sheets.' });
      // Map header text -> field key (so column order does not matter).
      const headerMap = new Map(EXCEL_COLUMNS.map(([k, h]) => [h.toLowerCase(), k]));
      const cols = {};
      ws.getRow(1).eachCell((cell, i) => { const k = headerMap.get(String(cell.value || '').trim().toLowerCase()); if (k) cols[i] = k; });
      if (!Object.values(cols).includes('name') && !Object.values(cols).includes('sku')) return res.status(400).json({ error: 'Header row not recognised. Use the template from "Excel format".' });
      const report = { created: 0, updated: 0, skipped: [] };
      const cellText = (v) => (v && typeof v === 'object' ? v.text ?? v.result ?? (v.richText ? v.richText.map((t) => t.text).join('') : '') : v);
      const last = await Product.findOne({ id: { $ne: null } }).sort({ id: -1 });
      let nextId = (last?.id || 0) + 1;
      for (let r = 2; r <= Math.min(ws.rowCount, 2001); r++) {
        const row = ws.getRow(r);
        const raw = {};
        for (const [i, k] of Object.entries(cols)) { const v = cellText(row.getCell(Number(i)).value); if (v !== null && v !== undefined && String(v).trim() !== '') raw[k] = typeof v === 'string' ? v.trim() : v; }
        if (!Object.keys(raw).length) continue;
        if ('featured' in raw) raw.featured = /^(yes|y|true|1)$/i.test(String(raw.featured));
        if ('tags' in raw) raw.tags = String(raw.tags).split(',');
        if ('status' in raw) raw.status = String(raw.status).toLowerCase();
        if ('productType' in raw) raw.productType = String(raw.productType).toLowerCase();
        const existing = (raw.sku && (await Product.findOne({ sku: String(raw.sku) }))) || (raw.slug && (await Product.findOne({ slug: String(raw.slug).toLowerCase() })));
        const { v, out } = await readBody(raw, { partial: !!existing, currentId: existing?._id });
        const status = out.status ?? existing?.status ?? 'draft';
        if (status === 'active' && !(out.img ?? existing?.img)) v.need('img', false, 'needs an image URL to be active');
        if (!v.ok) { report.skipped.push({ row: r, name: raw.name || raw.sku || '', reason: Object.values(v.details || {}).join(' ') || 'invalid' }); continue; }
        if (existing) { Object.assign(existing, out); await existing.save(); report.updated++; }
        else { await Product.create({ ...out, id: nextId++, status: out.status || 'draft' }); report.created++; }
      }
      await logActivity(req, 'product.import', '', `Excel import: ${report.created} created, ${report.updated} updated, ${report.skipped.length} skipped`);
      return res.json(report);
    } catch (e) { return next(e); }
  });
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
