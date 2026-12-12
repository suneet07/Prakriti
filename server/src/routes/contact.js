// server/src/routes/contact.js
// -----------------------------------------------------------------------------
// POST /api/contact: the Contact page form. Saved for the team to answer.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Message } from '../models/Message.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { checker, str, cleanPhone, EMAIL_RE } from '../lib/validate.js';
import { notify } from '../models/content.js';
import { adminAlert } from '../lib/mailer.js';

const router = Router();

router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 8 }), async (req, res, next) => {
  try {
    const b = req.body ?? {};
    const m = {
      name: str(b.name, 80),
      email: str(b.email, 120).toLowerCase(),
      phone: cleanPhone(b.phone),
      topic: str(b.topic, 40),
      orderNumber: str(b.orderNumber, 20).toUpperCase(),
      message: str(b.message, 3000),
    };
    const v = checker();
    v.need('name', m.name.length >= 2, 'Please enter your name.');
    v.need('email', EMAIL_RE.test(m.email), 'Please enter a valid email address.');
    v.need('message', m.message.length >= 10, 'Please write a few words (at least 10 characters).');
    if (!v.ok) return v.fail(res);

    await Message.create(m);
    notify({ type: 'enquiry', title: 'New contact message', body: `${m.name}: ${String(m.message || '').slice(0, 80)}`, link: '/admin/enquiries', permission: 'enquiries.view' });
    adminAlert('New contact message', [`${m.name} (${m.email || ''} ${m.phone || ''})`, String(m.message || '')]).catch(() => {});
    return res.status(201).json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
