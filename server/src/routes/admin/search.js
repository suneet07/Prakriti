// server/src/routes/admin/search.js
// -----------------------------------------------------------------------------
// GET /api/admin/search?q=...   the "Ctrl + K" quick search in the top bar.
// Looks in orders, products and customers at once (only the sections the
// staff member may see) and returns a few matches from each.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { User } from '../../models/User.js';
import { searchRegex } from '../../lib/adminHelpers.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const rx = searchRegex(req.query.q);
    if (!rx || String(req.query.q).trim().length < 2) return res.json({ orders: [], products: [], customers: [] });
    const may = (p) => req.permissions.has(p);
    const [orders, products, customers] = await Promise.all([
      may('orders.view') ? Order.find({ $or: [{ orderNumber: rx }, { 'contact.name': rx }, { 'contact.email': rx }, { 'contact.phone': rx }, { 'shipment.awb': rx }] }).sort({ createdAt: -1 }).limit(5) : [],
      may('products.view') ? Product.find({ deletedAt: null, $or: [{ name: rx }, { sku: rx }] }).limit(5) : [],
      may('customers.view') ? User.find({ $or: [{ name: rx }, { email: rx }, { phone: rx }] }).limit(5) : [],
    ]);
    return res.json({
      orders: orders.map((o) => ({ id: o._id, title: o.orderNumber, sub: `${o.contact.name} · ₹${o.total} · ${o.status}` })),
      products: products.map((p) => ({ id: p._id, title: p.name, sub: `${p.sku || p.slug} · ₹${p.price} · ${p.stock} in stock`, img: p.img })),
      customers: customers.map((u) => ({ id: u._id, title: u.name || u.email, sub: u.email })),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
