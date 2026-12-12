// server/src/lib/crud.js
// -----------------------------------------------------------------------------
// One factory for the many simple admin sections (coupons, banners, menus,
// CMS pages, blog, partners, team, attributes, quotations ...). Each gets the
// same AJAX API, so the React panel can use one list + form component:
//
//   GET    /             list   ?q= search  ?status=  ?page=  ?limit=  (+ extra filters)
//   GET    /:id          one item
//   POST   /             create         (permission: perms.create)
//   PATCH  /:id          update         (permission: perms.update)
//   DELETE /:id          to the Recycle Bin (or delete, for models without deletedAt)
//   POST   /:id/restore  back from the Recycle Bin
//   POST   /reorder      { ids: [...] } saves the drag-and-drop order as sortOrder
//
// The section only has to say how to CLEAN input (read) and what to SEND
// back (pub). Every change is written to the activity log.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { can } from '../middleware/adminSession.js';
import { logActivity } from '../models/Activity.js';
import { paging, listResult, searchRegex } from './adminHelpers.js';

/**
 * @param {object} o
 *   model       Mongoose model
 *   name        singular label for messages / activity ("coupon")
 *   perms       { view, create, update, delete }  permission strings
 *   search      fields matched by ?q=
 *   sort        default sort, e.g. { sortOrder: 1, createdAt: -1 }
 *   filter      (req) => extra Mongo filter from query params
 *   read        async (body, existing|null) => { data } | { error }
 *   pub         (doc) => plain object for the panel
 *   label       (doc) => short text for the activity log
 *   after       async (doc, action) => {} hook after a change (e.g. clear a cache)
 */
export function crudRouter(o) {
  const router = Router();
  const soft = !!o.model.schema.path('deletedAt');
  const pub = o.pub || ((d) => ({ id: d._id, ...d.toObject({ versionKey: false }), _id: undefined }));
  const label = o.label || ((d) => d.title || d.name || d.code || String(d._id));
  const alive = soft ? { deletedAt: null } : {};
  const find = (id) => o.model.findOne({ _id: id, ...alive }).catch(() => null);
  const after = o.after || (async () => {});

  router.get('/', can(o.perms.view), async (req, res, next) => {
    try {
      const pg = paging(req, Number(req.query.limit) || 50);
      const q = { ...alive, ...(o.filter ? o.filter(req) : {}) };
      if (req.query.status) q.status = String(req.query.status);
      const rx = searchRegex(req.query.q);
      if (rx && o.search?.length) q.$or = o.search.map((f) => ({ [f]: rx }));
      const [items, total] = await Promise.all([
        o.model.find(q).sort(o.sort || { createdAt: -1 }).skip(pg.skip).limit(pg.limit),
        o.model.countDocuments(q),
      ]);
      return res.json(listResult(items.map(pub), total, pg));
    } catch (err) { return next(err); }
  });

  router.post('/reorder', can(o.perms.update), async (req, res, next) => {
    try {
      const ids = Array.isArray(req.body?.ids) ? req.body.ids.slice(0, 500) : [];
      await Promise.all(ids.map((id, i) => o.model.updateOne({ _id: id }, { $set: { sortOrder: i + 1 } }).catch(() => null)));
      await logActivity(req, `${o.name}.reorder`, '', `Re-ordered ${o.name}s`);
      await after(null, 'reorder');
      return res.json({ ok: true });
    } catch (err) { return next(err); }
  });

  router.get('/:id', can(o.perms.view), async (req, res, next) => {
    try {
      const d = await find(req.params.id);
      if (!d) return res.status(404).json({ error: `That ${o.name} was not found.` });
      return res.json({ item: pub(d) });
    } catch (err) { return next(err); }
  });

  router.post('/', can(o.perms.create), async (req, res, next) => {
    try {
      const { error, data } = await o.read(req.body ?? {}, null, req);
      if (error) return res.status(400).json({ error });
      const d = await o.model.create(data);
      await logActivity(req, `${o.name}.create`, String(d._id), `Added ${o.name} "${label(d)}"`);
      await after(d, 'create');
      return res.status(201).json({ item: pub(d) });
    } catch (err) {
      if (err.code === 11000) return res.status(400).json({ error: `Another ${o.name} already uses that ${Object.keys(err.keyPattern || { value: 1 })[0]}.` });
      return next(err);
    }
  });

  router.patch('/:id', can(o.perms.update), async (req, res, next) => {
    try {
      const d = await find(req.params.id);
      if (!d) return res.status(404).json({ error: `That ${o.name} was not found.` });
      const { error, data } = await o.read({ ...d.toObject(), ...req.body }, d, req);
      if (error) return res.status(400).json({ error });
      Object.assign(d, data);
      await d.save();
      await logActivity(req, `${o.name}.update`, String(d._id), `Edited ${o.name} "${label(d)}"`);
      await after(d, 'update');
      return res.json({ item: pub(d) });
    } catch (err) {
      if (err.code === 11000) return res.status(400).json({ error: `Another ${o.name} already uses that ${Object.keys(err.keyPattern || { value: 1 })[0]}.` });
      return next(err);
    }
  });

  router.delete('/:id', can(o.perms.delete), async (req, res, next) => {
    try {
      const d = await find(req.params.id);
      if (!d) return res.status(404).json({ error: `That ${o.name} was not found.` });
      if (soft) { d.deletedAt = new Date(); await d.save(); } else await d.deleteOne();
      await logActivity(req, `${o.name}.delete`, String(d._id), `${soft ? 'Moved to the recycle bin' : 'Deleted'}: ${o.name} "${label(d)}"`);
      await after(d, 'delete');
      return res.json({ ok: true, trashed: soft });
    } catch (err) { return next(err); }
  });

  return router;
}

/* ---------- Small input cleaners used by the sections ---------- */
export const txt = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
export const num = (v, min = 0, max = 1e9) => Math.min(max, Math.max(min, Number(v) || 0));
export const int = (v, min = 0, max = 1e9) => Math.floor(num(v, min, max));
export const bool = (v) => v === true || v === 'true' || v === 1 || v === '1';
export const oneOf = (v, list, def) => (list.includes(v) ? v : def);
export const dateOrNull = (v) => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
/** A URL that is either site-relative (/shop) or http(s). Anything else ('javascript:') becomes ''. */
export const safeUrl = (v, max = 500) => { const s = txt(v, max); return /^(\/(?!\/)|https?:\/\/|mailto:|tel:|#)/i.test(s) ? s : s ? '' : ''; };
export const list = (v, max = 50, each = 60) => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map((x) => txt(x, each)).filter(Boolean).slice(0, max);
