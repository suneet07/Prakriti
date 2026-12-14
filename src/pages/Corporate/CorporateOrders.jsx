// pages/Corporate/CorporateOrders.jsx
// -----------------------------------------------------------------------------
// /corporate-orders: what we offer for organisations + "Request a quote" form.
// The form posts to /api/quotes (saved in MongoDB) and shows the reference
// number (Q-XXXXXX) the team will quote back.
//
// Client review 2026-12-14: every field now validates in the browser
// (lib/validate.js): mobile = exactly 10 digits (letters can't be typed),
// names/city = letters only, quantity = whole number, date = not in the past.
// Errors show under each field when you leave it or press Submit. The two
// dropdowns use the site's own Select instead of the browser menu.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { focus } from '../../lib/focus.js'; // keep photo subjects in view when cropped
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { CORPORATE } from '../../data/homeContent.js';
import { CONTACT } from '../../data/contact.js';
import { api } from '../../lib/api.js';
import Select from '../../components/shared/Select.jsx';
import { useSeo } from '../../hooks/useSeo.js';
import { clean, check, validate } from '../../lib/validate.js';
import './CorporateOrders.css';

const PURPOSES = ['Corporate gifting', 'Festive hampers', 'Employee welcome kits', 'Conference / event gifts', 'Wedding / return gifts', 'Something else'];
const BUDGETS = ['Under ₹500', '₹500 – ₹1,000', '₹1,000 – ₹2,500', '₹2,500 – ₹5,000', 'Above ₹5,000'];
const EMPTY = { name: '', company: '', email: '', phone: '', purpose: PURPOSES[0], quantity: '', budget: '', neededBy: '', city: '', message: '' };

export default function CorporateOrders() {
  const reduce = useReducedMotion();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '', reference: '' });

  useSeo({ title: 'Corporate & bulk gifting orders', description: 'Curated corporate gifts, festive hampers and employee welcome kits made by women-led enterprises and artisans. Request a quote from Prakritik.' });

  // Per-field cleaner (what may be typed) and rule (what is valid).
  const CLEAN = { name: clean.name, phone: clean.phone, email: clean.email, quantity: clean.integer, city: clean.name };
  const RULES = {
    name: (v) => check.name(v, 'Your name'),
    company: (v) => check.required(v, 'Organisation'),
    email: (v) => check.email(v),
    phone: (v) => check.phone(v),
    quantity: (v) => check.integer(v, { min: 1, max: 100000, label: 'Quantity' }),
    neededBy: (v) => check.futureDate(v),
    city: (v) => (v ? check.name(v, 'City') : ''),
  };

  const setValue = (k, v) => {
    const value = CLEAN[k] ? CLEAN[k](v) : v;
    setForm((f) => ({ ...f, [k]: value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const set = (k) => (e) => setValue(k, e.target.value);
  // Show a field's error as soon as the visitor leaves it.
  const blur = (k) => () => { const msg = RULES[k]?.(form[k]); if (msg) setErrors((x) => ({ ...x, [k]: msg })); };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(Object.fromEntries(Object.entries(RULES).map(([k, rule]) => [k, rule(form[k])])));
    if (Object.keys(found).length) {
      setErrors(found);
      // Jump to the first field with a problem.
      document.querySelector('.corpage__form .has-error input, .corpage__form .has-error button')?.focus();
      return;
    }
    setState({ busy: true, error: '', reference: '' });
    try {
      const d = await api('/quotes', { method: 'POST', body: form });
      setState({ busy: false, error: '', reference: d.reference });
      setForm(EMPTY);
    } catch (err) {
      setErrors(err.details ?? {});
      setState({ busy: false, error: err.message, reference: '' });
    }
  };

  const field = (k, label, props = {}) => (
    <label className={`field${errors[k] ? ' has-error' : ''}`}>
      <span>{label}</span>
      <input className="input" value={form[k]} onChange={set(k)} onBlur={blur(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </label>
  );

  return (
    <>
      <main className="page container corpage">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Corporate orders</li></ol>
          <p className="corpage__label">{CORPORATE.label}</p>
          <MaskWords as="h1" className="page-title" text={CORPORATE.title} />
          <p className="page-lede">{CORPORATE.intro}</p>
        </header>

        {/* What we make for organisations */}
        <ul className="corpage__offers">
          {CORPORATE.offerings.map((o, i) => (
            <motion.li
              key={o.name}
              initial={reduce ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-10%' }}
              transition={{ duration: 0.7, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <img src={o.img} alt="" style={{ objectPosition: o.pos }} loading="lazy" />
              <span>{o.name}</span>
            </motion.li>
          ))}
        </ul>

        <div className="corpage__grid">
          <aside className="corpage__how">
            <h2 className="h-sub">How it works</h2>
            <ol>
              {CORPORATE.steps.map((s, i) => <li key={s}><b>{String(i + 1).padStart(2, '0')}</b>{s}</li>)}
            </ol>
            <p>{CORPORATE.help}</p>
            <p className="corpage__direct">Prefer to talk? Call <a href={CONTACT.phoneHref}>{CONTACT.phone}</a> or <a href={CONTACT.whatsapp} target="_blank" rel="noreferrer">WhatsApp us</a>.</p>

            {/* Fills the space beside the (taller) quote form, which the client
                flagged as empty: three quick highlights + a craft photo that
                stretches to the bottom of the form. */}
            <ul className="corpage__perks">
              {CORPORATE.highlights.map((h) => (
                <li key={h.title}><b>{h.title}</b><span>{h.note}</span></li>
              ))}
            </ul>
            <figure className="corpage__photo">
              <img src="/images/hands-weaving-basket.jpg" alt="Hands weaving a basket" loading="lazy" style={focus('/images/hands-weaving-basket.jpg')} />
              <figcaption>Every hamper is packed by women-led enterprises we work with.</figcaption>
            </figure>
          </aside>

          <form id="corporate-quote" className="panel corpage__form" onSubmit={submit} noValidate>
            <h2 className="h-sub">Request a corporate quote</h2>
            {state.reference ? (
              <div className="notice notice--ok" role="status">
                <p><b>Thank you! Your request is in.</b></p>
                <p>Your reference is <b>{state.reference}</b>. Our team will get back to you within one working day.</p>
                <button type="button" className="sbtn sbtn--line" onClick={() => setState({ busy: false, error: '', reference: '' })}>Send another request</button>
              </div>
            ) : (
              <>
                <div className="form-grid">
                  {field('name', 'Your name *', { autoComplete: 'name', maxLength: 60 })}
                  {field('company', 'Organisation *', { autoComplete: 'organization', maxLength: 100 })}
                  {field('email', 'Work email *', { type: 'email', autoComplete: 'email', placeholder: 'name@company.com' })}
                  {/* text + numeric keypad, digits only, exactly 10 */}
                  {field('phone', 'Mobile number *', { type: 'tel', inputMode: 'numeric', autoComplete: 'tel-national', placeholder: '10-digit mobile', pattern: '[6-9][0-9]{9}' })}
                  <div className="field">
                    <Select label="What is it for?" showLabel value={form.purpose} onChange={(v) => setValue('purpose', v)} options={PURPOSES.map((p) => ({ value: p, label: p }))} />
                  </div>
                  {field('quantity', 'Approx. quantity *', { type: 'text', inputMode: 'numeric', placeholder: 'e.g. 50' })}
                  <div className="field">
                    <Select label="Budget per unit" showLabel value={form.budget} onChange={(v) => setValue('budget', v)} options={[{ value: '', label: 'Not sure yet' }, ...BUDGETS.map((b) => ({ value: b, label: b }))]} />
                  </div>
                  {field('neededBy', 'Needed by', { type: 'date', min: new Date().toISOString().slice(0, 10) })}
                  <label className={`field span-2${errors.city ? ' has-error' : ''}`}>
                    <span>Delivery city</span>
                    <input className="input" value={form.city} onChange={set('city')} onBlur={blur('city')} autoComplete="address-level2" maxLength={60} />
                    {errors.city && <p className="field-error">{errors.city}</p>}
                  </label>
                  <label className="field span-2">
                    <span>Tell us more <small>(theme, branding, items you liked…)</small></span>
                    <textarea className="textarea" rows={4} maxLength={2000} value={form.message} onChange={set('message')} />
                    <p className="field-hint">{form.message.length} / 2000</p>
                  </label>
                </div>
                <button className="sbtn sbtn--solid sbtn--block" disabled={state.busy}>{state.busy ? 'Sending…' : 'Request a quote'}</button>
                {state.error && <p className="notice notice--err" role="alert">{state.error}</p>}
              </>
            )}
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}
