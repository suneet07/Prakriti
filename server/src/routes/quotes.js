// server/src/routes/quotes.js
// -----------------------------------------------------------------------------
// POST /api/quotes: "Request a corporate quote" form (/corporate-orders).
// Saves the enquiry and returns a reference like Q-4F8K2M for the customer.
// -----------------------------------------------------------------------------
import { Router } from 'express';
import { Quote } from '../models/Quote.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { checker, str, cleanPhone, EMAIL_RE, PHONE_RE } from '../lib/validate.js';
import { code } from '../lib/ids.js';
import { notify } from '../models/content.js';
import { adminAlert } from '../lib/mailer.js';

const router = Router();

router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 8 }), async (req, res, next) => {
  try {
    const b = req.body ?? {};
    const q = {
      name: str(b.name, 80),
      company: str(b.company, 120),
      email: str(b.email, 120).toLowerCase(),
      phone: cleanPhone(b.phone).replace(/^\+91/, ''),
      purpose: str(b.purpose, 80),
      quantity: Math.max(0, Math.floor(Number(b.quantity) || 0)),
      budget: str(b.budget, 60),
      neededBy: b.neededBy ? new Date(str(b.neededBy, 20)) : undefined,
      city: str(b.city, 60),
      message: str(b.message, 2000),
    };
    if (q.neededBy && Number.isNaN(q.neededBy.getTime())) q.neededBy = undefined;

    const v = checker();
    v.need('name', q.name.length >= 2, 'Please enter your name.');
    v.need('company', q.company.length >= 2, 'Please enter your organisation.');
    v.need('email', EMAIL_RE.test(q.email), 'Please enter a valid email address.');
    v.need('phone', PHONE_RE.test(q.phone), 'Please enter a valid 10-digit mobile number.');
    v.need('quantity', q.quantity >= 1, 'Roughly how many units do you need?');
    if (!v.ok) return v.fail(res);

    const quote = await Quote.create({ ...q, reference: code('Q') });
    notify({ type: 'enquiry', title: `Corporate enquiry ${quote.reference}`, body: `${q.company} · ${q.quantity} units`, link: '/admin/enquiries?tab=quotes', permission: 'enquiries.view' });
    adminAlert(`New corporate enquiry ${quote.reference}`, [`${q.name}, ${q.company} (${q.email}, ${q.phone})`, `${q.quantity} units · ${q.purpose}`, q.message]).catch(() => {});
    console.log(`[quotes] new enquiry ${quote.reference} from ${q.company}`);
    return res.status(201).json({ reference: quote.reference });
  } catch (err) {
    return next(err);
  }
});

export default router;
