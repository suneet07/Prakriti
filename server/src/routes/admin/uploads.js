// server/src/routes/admin/uploads.js
// -----------------------------------------------------------------------------
// POST /api/admin/uploads?kind=image|video|icon   multipart field "file" -> { url }
//
// One upload endpoint for banners, blog images, logos, partner logos, team
// photos and hero videos. Files land in server/uploads/<kind>s/<random>.<ext>
// and are served at /uploads/... The name is always random (never the
// uploader's), only the listed types are accepted, and SVG is refused (it can
// carry scripts).
// -----------------------------------------------------------------------------
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../../config.js';

const router = Router();

const KINDS = {
  image: { max: 4, types: { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' } },
  icon: { max: 1, types: { 'image/png': '.png', 'image/x-icon': '.ico', 'image/vnd.microsoft.icon': '.ico', 'image/webp': '.webp' } },
  video: { max: 50, types: { 'video/mp4': '.mp4', 'video/webm': '.webm', 'video/ogg': '.ogv', 'video/quicktime': '.mov' } },
};

/* Anyone who can edit something that has pictures may upload. */
const MAY_UPLOAD = ['products.update', 'products.create', 'content.manage', 'blog.manage', 'settings.update', 'seo.manage', 'categories.update'];

router.post('/', (req, res, next) => {
  if (!MAY_UPLOAD.some((p) => req.permissions.has(p))) return res.status(403).json({ error: 'You do not have permission to upload files.' });
  const kind = KINDS[req.query.kind] ? req.query.kind : 'image';
  const k = KINDS[kind];
  const upload = multer({
    storage: multer.diskStorage({
      destination: (r, f, cb) => { const dir = path.join(UPLOAD_DIR, `${kind}s`); fs.mkdirSync(dir, { recursive: true }); cb(null, dir); },
      filename: (r, f, cb) => cb(null, `${crypto.randomBytes(10).toString('hex')}${k.types[f.mimetype]}`),
    }),
    limits: { fileSize: k.max * 1024 * 1024, files: 1 },
    fileFilter: (r, f, cb) => cb(null, !!k.types[f.mimetype]),
  });
  return upload.single('file')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: `File must be ${k.max} MB or smaller.` });
    if (err) return next(err);
    if (!req.file) return res.status(400).json({ error: `Choose a ${Object.values(k.types).filter((v, i, a) => a.indexOf(v) === i).join(', ')} file.` });
    return res.status(201).json({ url: `/uploads/${kind}s/${req.file.filename}` });
  });
});

export default router;
