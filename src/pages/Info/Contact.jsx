// pages/Info/Contact.jsx
// -----------------------------------------------------------------------------
// /contact: ways to reach us + a message form (POST /api/contact, saved in
// MongoDB for the team).
// Client review 2026-12-14: fields validated in the browser (lib/validate.js),
// phone digits only (10), topic uses the site's own dropdown.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { CONTACT } from '../../data/pages.js';
import { api } from '../../lib/api.js';
import { clean, check, validate } from '../../lib/validate.js';
import Select from '../../components/shared/Select.jsx';
import './Info.css';

const TOPICS = ['An order', 'A product', 'Corporate / bulk', 'Something else'];

export default function Contact() {
  const { user } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', phone: '', topic: TOPICS[0], orderNumber: '', message: '' });
  const [errors, setErrors] = useState({});
  const [state, setState] = useState({ busy: false, error: '', sent: false });

  useEffect(() => { document.title = 'Contact us | Prakritik'; }, []);
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name || '', email: f.email || user.email || '' }));
  }, [user]);

  const CLEAN = { name: clean.name, email: clean.email, phone: clean.phone };
  const RULES = {
    name: (v) => check.name(v),
    email: (v) => check.email(v),
    phone: (v) => check.phone(v, { optional: true }),
    message: (v) => check.minLength(v, 10, 'Message'),
  };
  const setValue = (k, v) => { setForm((f) => ({ ...f, [k]: CLEAN[k] ? CLEAN[k](v) : v })); setErrors((x) => ({ ...x, [k]: undefined })); };
  const set = (k) => (e) => setValue(k, e.target.value);
  const blur = (k) => () => { const msg = form[k] ? RULES[k]?.(form[k]) : ''; if (msg) setErrors((x) => ({ ...x, [k]: msg })); };

  const submit = async (e) => {
    e.preventDefault();
    const found = validate(Object.fromEntries(Object.entries(RULES).map(([k, r]) => [k, r(form[k])])));
    if (Object.keys(found).length) { setErrors(found); return; }
    setState({ busy: true, error: '', sent: false });
    try {
      await api('/contact', { method: 'POST', body: form });
      setState({ busy: false, error: '', sent: true });
    } catch (err) {
      setErrors(err.details ?? {});
      setState({ busy: false, error: err.message, sent: false });
    }
  };

  const err = (k) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <>
      <main className="page container">
        <header className="page-head">
          <ol className="crumbs"><li><Link to="/">Home</Link></li><li>Contact</li></ol>
          <h1 className="page-title">We’d love to <em>hear from you</em></h1>
          <p className="page-lede">Questions about an order, a gift idea or a bulk requirement? Reach us any way you like.</p>
        </header>

        <div className="contact">
          {/* Left column: contact list + a photo that stretches to the form's
              height, so there is no empty block under the list on wide screens. */}
          <div className="contact__side">
          <ul className="contact__ways">
            <li><span>Email</span><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></li>
            <li><span>Phone</span><a href={CONTACT.phoneHref}>{CONTACT.phone}</a></li>
            <li><span>WhatsApp</span><a href={CONTACT.whatsapp} target="_blank" rel="noreferrer">Chat with us</a></li>
            <li><span>Studio</span><a href={CONTACT.mapHref} target="_blank" rel="noreferrer">{CONTACT.address}</a></li>
            <li><span>Hours</span><p>{CONTACT.hours}</p></li>
          </ul>
          <figure className="contact__photo">
            <img src="/images/artisan-clay-pots.jpg" alt="An artisan shaping clay pots" loading="lazy" style={{ objectPosition: '50% 8%' }} />
          </figure>
          </div>

          <form className="panel contact__form" onSubmit={submit} noValidate>
            <h2 className="h-sub">Send a message</h2>
            {state.sent ? (
              <div className="notice notice--ok" role="status">
                <p><b>Thanks, your message is with us.</b> We reply within one working day.</p>
              </div>
            ) : (
              <>
                <div className="form-grid">
                  <label className={`field${errors.name ? ' has-error' : ''}`}><span>Name</span><input className="input" value={form.name} onChange={set('name')} onBlur={blur('name')} autoComplete="name" maxLength={60} />{err('name')}</label>
                  <label className={`field${errors.email ? ' has-error' : ''}`}><span>Email</span><input className="input" type="email" value={form.email} onChange={set('email')} onBlur={blur('email')} autoComplete="email" />{err('email')}</label>
                  <label className={`field${errors.phone ? ' has-error' : ''}`}><span>Phone <small>(optional)</small></span><input className="input" type="tel" inputMode="numeric" placeholder="10-digit mobile" value={form.phone} onChange={set('phone')} onBlur={blur('phone')} autoComplete="tel-national" />{err('phone')}</label>
                  <div className="field"><Select label="About" showLabel value={form.topic} onChange={(v) => setValue('topic', v)} options={TOPICS.map((t) => ({ value: t, label: t }))} /></div>
                  {form.topic === 'An order' && (
                    <label className="field span-2"><span>Order number <small>(optional)</small></span><input className="input" placeholder="PRK-XXXXXX" value={form.orderNumber} maxLength={12} onChange={(e) => setForm({ ...form, orderNumber: e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} /></label>
                  )}
                  <label className={`field span-2${errors.message ? ' has-error' : ''}`}><span>Message</span><textarea className="textarea" rows={5} maxLength={3000} value={form.message} onChange={set('message')} onBlur={blur('message')} />{err('message')}</label>
                </div>
                <button className="sbtn sbtn--solid sbtn--block" disabled={state.busy}>{state.busy ? 'Sending…' : 'Send message'}</button>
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
