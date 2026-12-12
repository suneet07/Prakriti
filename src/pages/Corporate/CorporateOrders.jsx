// pages/Corporate/CorporateOrders.jsx
// -----------------------------------------------------------------------------
// /corporate-orders: what we offer for organisations + "Request a quote" form.
// The form posts to /api/quotes (saved in MongoDB) and shows the reference
// number (Q-XXXXXX) the team will quote back.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import Footer from '../../components/Footer/Footer.jsx';
import { MaskWords } from '../../components/shared/motionKit.jsx';
import { CORPORATE } from '../../data/homeContent.js';
import { CONTACT } from '../../data/contact.js';
import { api } from '../../lib/api.js';
import './CorporateOrders.css';

const PURPOSES = ['Corporate gifting', 'Festive hampers', 'Employee welcome kits', 'Conference / event gifts', 'Wedding / return gifts', 'Something else'];
const BUDGETS = ['Under ₹500', '₹500 – ₹1,000', '₹1,000 – ₹2,500', '₹2,500 – ₹5,000', 'Above ₹5,000'];
const EMPTY = { name: '', company: '', email: '', phone: '', purpose: PURPOSES[0], quantity: '', budget: '', neededBy: '', city: '', message: '' };

export default function CorporateOrders() {
  const reduce = useReducedMotion();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '', reference: '' });

  useEffect(() => { document.title = 'Corporate & bulk orders | Prakritik'; }, []);

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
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
      <input className="input" value={form[k]} onChange={set(k)} {...props} />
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
                  {field('name', 'Your name', { autoComplete: 'name' })}
                  {field('company', 'Organisation', { autoComplete: 'organization' })}
                  {field('email', 'Work email', { type: 'email', autoComplete: 'email' })}
                  {field('phone', 'Mobile number', { type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
                  <label className="field">
                    <span>What is it for?</span>
                    <select className="select" value={form.purpose} onChange={set('purpose')}>{PURPOSES.map((p) => <option key={p}>{p}</option>)}</select>
                  </label>
                  {field('quantity', 'Approx. quantity', { type: 'number', min: 1, inputMode: 'numeric' })}
                  <label className="field">
                    <span>Budget per unit</span>
                    <select className="select" value={form.budget} onChange={set('budget')}>
                      <option value="">Not sure yet</option>
                      {BUDGETS.map((b) => <option key={b}>{b}</option>)}
                    </select>
                  </label>
                  {field('neededBy', 'Needed by', { type: 'date', min: new Date().toISOString().slice(0, 10) })}
                  <label className="field span-2">
                    <span>Delivery city</span>
                    <input className="input" value={form.city} onChange={set('city')} autoComplete="address-level2" />
                  </label>
                  <label className="field span-2">
                    <span>Tell us more <small>(theme, branding, items you liked…)</small></span>
                    <textarea className="textarea" rows={4} maxLength={2000} value={form.message} onChange={set('message')} />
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
