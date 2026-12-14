// server/src/controllers/contact.controller.js
// -----------------------------------------------------------------------------
// Contact form handler (POST /api/contact).
// Validates, saves the message, and triggers admin bell + email alerts.
// -----------------------------------------------------------------------------
import { Message } from '../models/Message.js';
import { checker, str, cleanPhone, EMAIL_RE, PHONE_RE } from '../lib/validate.js';
import { notify } from '../models/content.js';
import { adminAlert } from '../services/mailer.js';

export async function submitContact(req, res, next) {
  try {
    const b = req.body ?? {};
    const m = {
      name: str(b.name, 80),
      email: str(b.email, 120).toLowerCase(),
      phone: cleanPhone(b.phone).replace(/^\+91/, ''), // stored as plain 10 digits like orders/quotes
      topic: str(b.topic, 40),
      orderNumber: str(b.orderNumber, 20).toUpperCase(),
      message: str(b.message, 3000),
    };
    const v = checker();
    v.need('name', m.name.length >= 2, 'Please enter your name.');
    v.need('email', EMAIL_RE.test(m.email), 'Please enter a valid email address.');
    // AUDIT FIX: phone is optional here, but when given it must be a real
    // 10-digit Indian mobile (it was saved unchecked before).
    v.need('phone', !m.phone || PHONE_RE.test(m.phone), 'Please enter a valid 10-digit mobile number.');
    v.need('message', m.message.length >= 10, 'Please write a few words (at least 10 characters).');
    if (!v.ok) return v.fail(res);

    await Message.create(m);
    notify({ type: 'enquiry', title: 'New contact message', body: `${m.name}: ${String(m.message || '').slice(0, 80)}`, link: '/admin/enquiries', permission: 'enquiries.view' });
    adminAlert('New contact message', [`${m.name} (${m.email || ''} ${m.phone || ''})`, String(m.message || '')]).catch(() => {});
    return res.status(201).json({ ok: true });
  } catch (err) {
    return next(err);
  }
}
