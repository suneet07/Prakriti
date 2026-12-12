// pages/Checkout/Checkout.jsx
// -----------------------------------------------------------------------------
// /checkout: contact + delivery address + shipping speed + coupon + payment,
// with the live order summary on the right (sticky on desktop, top on phones).
//
// Flow
//  1. Validate here (instant feedback), then POST /api/orders (with coupon &
//     shippingMethod so the server computes the exact same totals).
//  2. Cash on Delivery: done. Go to /order/<number>?k=<key>.
//  3. Razorpay: open the payment popup; on success POST /verify, then go to
//     the order page. If the popup is closed, the order waits on its page
//     with a "Pay now" button.
// -----------------------------------------------------------------------------
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Footer from '../../components/Footer/Footer.jsx';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';
import { useSeo } from '../../hooks/useSeo.js';
import { api } from '../../lib/api.js';
import { payWithRazorpay } from '../../lib/razorpayCheckout.js';
import { INDIAN_STATES } from '../../lib/states.js';
import { rupees, totalsFor } from '../../lib/pricing.js';
import { rememberOrder } from '../Order/recentOrders.js';
import './Checkout.css';

const SAVED = 'prk_checkout_details';
const EMPTY = { name: '', email: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', note: '' };

// Same rules as the server (server/src/lib/validate.js).
function validate(f) {
  const e = {};
  if (f.name.trim().length < 2) e.name = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = 'Please enter a valid email address.';
  if (!/^(\+91[\s-]?)?[6-9]\d{9}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Please enter a valid 10-digit mobile number.';
  if (f.line1.trim().length < 5) e.line1 = 'Please enter your house / street address.';
  if (f.city.trim().length < 2) e.city = 'Please enter your city.';
  if (!f.state) e.state = 'Please choose your state.';
  if (!/^[1-9]\d{5}$/.test(f.pincode.trim())) e.pincode = 'Please enter a valid 6-digit PIN code.';
  return e;
}

export default function Checkout() {
  const navigate = useNavigate();
  const { lines, clear } = useCart();
  const { user, ready } = useAuth();
  const { config, rules } = useSite();
  const [form, setForm] = useState(() => {
    try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(SAVED) ?? '{}') }; } catch { return EMPTY; }
  });
  const [errors, setErrors] = useState({});
  const [method, setMethod] = useState('cod');
  const [shippingMethod, setShippingMethod] = useState('standard');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState(null); // { code, discount, description }
  const [couponErr, setCouponErr] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  useSeo({ title: 'Checkout', path: '/checkout' });

  const online = !!config?.razorpay;
  const codEnabled = config?.cod !== false;

  // Prefer Razorpay by default when online payments are live.
  useEffect(() => {
    if (online) setMethod('razorpay');
    else if (codEnabled) setMethod('cod');
  }, [online, codEnabled]);

  // Fill name + email from the Google account when empty.
  useEffect(() => {
    if (user) setForm((f) => ({ ...f, name: f.name || user.name || '', email: f.email || user.email || '' }));
  }, [user]);

  // Live totals from shared pricing rules (incl. coupon, express, COD fee).
  const baseTotals = useMemo(
    () => totalsFor(lines, rules, { discount: coupon?.discount || 0, method: shippingMethod, cod: false }),
    [lines, rules, coupon, shippingMethod]
  );
  const codOverLimit = rules.codMax > 0 && baseTotals.total > rules.codMax;
  const codOk = codEnabled && !codOverLimit;

  useEffect(() => {
    if (!codOk && method === 'cod' && online) setMethod('razorpay');
  }, [codOk, method, online]);

  const totals = useMemo(
    () => totalsFor(lines, rules, { discount: coupon?.discount || 0, method: shippingMethod, cod: method === 'cod' && codOk }),
    [lines, rules, coupon, shippingMethod, method, codOk]
  );

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponErr('');
    setCouponBusy(true);
    try {
      const r = await api('/site/coupon', {
        method: 'POST',
        body: { code, subtotal: baseTotals.subtotal, email: form.email.trim(), phone: form.phone.trim() },
      });
      setCoupon(r);
      setCouponInput(r.code);
    } catch (err) {
      setCoupon(null);
      setCouponErr(err.message || 'Invalid coupon code.');
    } finally {
      setCouponBusy(false);
    }
  };

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const field = (k, label, props = {}, span = false) => (
    <label className={`field${errors[k] ? ' has-error' : ''}${span ? ' span-2' : ''}`}>
      <span>{label}</span>
      <input className="input" value={form[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </label>
  );

  const placeOrder = async (e) => {
    e.preventDefault();
    setFormError('');
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector('.field.has-error input, .field.has-error select')?.focus();
      return;
    }
    setBusy(true);
    try {
      const { note, ...rest } = form;
      localStorage.setItem(SAVED, JSON.stringify({ ...rest, note: '' }));
      const d = await api('/orders', {
        method: 'POST',
        body: {
          contact: { name: form.name, email: form.email, phone: form.phone },
          address: { line1: form.line1, line2: form.line2, city: form.city, state: form.state, pincode: form.pincode },
          note,
          paymentMethod: method,
          shippingMethod,
          coupon: coupon?.code || '',
          items: lines.map((l) => ({ slug: l.slug, qty: l.qty, personalization: l.personalization })),
        },
      });
      const number = d.order.orderNumber;
      rememberOrder(number, d.key);
      clear(); // the order exists now, whatever happens with the payment
      const orderUrl = `/order/${number}?k=${encodeURIComponent(d.key)}`;

      if (method === 'razorpay' && d.razorpay) {
        try {
          const result = await payWithRazorpay(d.razorpay);
          await api(`/orders/${number}/verify`, { method: 'POST', body: { ...result, k: d.key } });
        } catch {
          // Closed or failed: the order page shows "Pay now" to try again.
        }
      }
      navigate(orderUrl, { replace: true });
    } catch (err) {
      if (err.details) setErrors(err.details);
      setFormError(err.message);
      setBusy(false);
    }
  };

  if (ready && !user) {
    return (
      <>
        <main className="page container empty">
          <h1 className="page-title">Sign in to place your order</h1>
          <p>Please sign in or create an account to complete your order and track delivery updates. Your cart items will stay saved.</p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link className="sbtn sbtn--solid" to="/login?next=/checkout">Sign in</Link>
            <Link className="sbtn sbtn--line" to="/register?next=/checkout">Create an account</Link>
          </div>
        </main>
        <Footer />
      </>
    );
  }

  if (!lines.length && !busy) {
    return (
      <>
        <main className="page container empty">
          <h1 className="page-title">Your cart is empty</h1>
          <p>Add a gift or two, then come back here to check out.</p>
          <Link className="sbtn sbtn--solid" to="/shop">Browse the shop</Link>
        </main>
        <Footer />
      </>
    );
  }

  return (
    <>
      <main className="page container checkout">
        <ol className="crumbs"><li><Link to="/">Home</Link></li><li><Link to="/shop">Shop</Link></li><li>Checkout</li></ol>
        <h1 className="page-title">Checkout</h1>

        <form className="checkout__grid" onSubmit={placeOrder} noValidate>
          <div className="checkout__form">
            <section className="checkout__step">
              <h2 className="h-sub"><span>1</span> Contact</h2>
              <div className="form-grid">
                {field('name', 'Full name', { autoComplete: 'name', required: true }, true)}
                {field('email', 'Email', { type: 'email', autoComplete: 'email', required: true })}
                {field('phone', 'Mobile number', { type: 'tel', autoComplete: 'tel', inputMode: 'tel', placeholder: '10-digit mobile', required: true })}
              </div>
            </section>

            <section className="checkout__step">
              <h2 className="h-sub"><span>2</span> Delivery address</h2>
              <div className="form-grid">
                {field('line1', 'House / flat, street', { autoComplete: 'address-line1', required: true }, true)}
                {field('line2', 'Area, landmark (optional)', { autoComplete: 'address-line2' }, true)}
                {field('city', 'City', { autoComplete: 'address-level2', required: true })}
                <label className={`field${errors.state ? ' has-error' : ''}`}>
                  <span>State</span>
                  <select className="select" value={form.state} onChange={set('state')} autoComplete="address-level1" required>
                    <option value="">Choose…</option>
                    {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  {errors.state && <p className="field-error">{errors.state}</p>}
                </label>
                {field('pincode', 'PIN code', { inputMode: 'numeric', maxLength: 6, autoComplete: 'postal-code', required: true })}
                <label className="field span-2">
                  <span>Note for us <small>(optional: gift wrap, delivery time…)</small></span>
                  <textarea className="textarea" rows={2} maxLength={300} value={form.note} onChange={set('note')} />
                </label>
              </div>
            </section>

            {rules.expressEnabled && (
              <section className="checkout__step">
                <h2 className="h-sub"><span>3</span> Delivery speed</h2>
                <div className="paychoice" role="radiogroup" aria-label="Delivery speed">
                  <label className={`paychoice__opt${shippingMethod === 'standard' ? ' is-on' : ''}`}>
                    <input type="radio" name="ship" value="standard" checked={shippingMethod === 'standard'} onChange={() => setShippingMethod('standard')} />
                    <span>
                      <b>Standard delivery · {baseTotals.subtotal - baseTotals.discount >= rules.freeAbove ? 'Free' : rupees(rules.fee)}</b>
                      <small>{rules.eta}</small>
                    </span>
                  </label>
                  <label className={`paychoice__opt${shippingMethod === 'express' ? ' is-on' : ''}`}>
                    <input type="radio" name="ship" value="express" checked={shippingMethod === 'express'} onChange={() => setShippingMethod('express')} />
                    <span>
                      <b>Express delivery · {rupees(rules.expressFee)}</b>
                      <small>{rules.expressEta}</small>
                    </span>
                  </label>
                </div>
              </section>
            )}

            <section className="checkout__step">
              <h2 className="h-sub"><span>{rules.expressEnabled ? 4 : 3}</span> Payment</h2>
              <div className="paychoice" role="radiogroup" aria-label="Payment method">
                <label className={`paychoice__opt${method === 'razorpay' ? ' is-on' : ''}${online ? '' : ' is-off'}`}>
                  <input type="radio" name="pay" value="razorpay" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} disabled={!online} />
                  <span>
                    <b>Pay online</b>
                    <small>{online ? 'UPI, cards, net banking and wallets via Razorpay' : 'Online payment is not set up yet'}</small>
                  </span>
                </label>
                <label className={`paychoice__opt${method === 'cod' ? ' is-on' : ''}${codOk ? '' : ' is-off'}`}>
                  <input type="radio" name="pay" value="cod" checked={method === 'cod'} onChange={() => setMethod('cod')} disabled={!codOk} />
                  <span>
                    <b>Cash on Delivery{rules.codFee > 0 && codOk ? ` (+${rupees(rules.codFee)})` : ''}</b>
                    <small>
                      {!codEnabled
                        ? 'Not available right now'
                        : codOverLimit
                          ? `Only available on orders up to ${rupees(rules.codMax)}`
                          : rules.codFee > 0
                            ? `Pay when your order arrives · ${rupees(rules.codFee)} COD handling fee`
                            : 'Pay when your order arrives. No extra fee.'}
                    </small>
                  </span>
                </label>
              </div>
              {errors.paymentMethod && <p className="field-error">{errors.paymentMethod}</p>}
              {errors.items && <p className="notice notice--err">{errors.items}</p>}
            </section>
          </div>

          {/* ---------- Summary ---------- */}
          <aside className="checkout__sum panel" aria-label="Order summary">
            <h2 className="h-sub">Order summary</h2>
            <ul className="osum">
              {lines.map((l) => (
                <li key={l.key}>
                  <span className="osum__img"><img src={l.product.img} alt="" /><i>{l.qty}</i></span>
                  <span className="osum__name">
                    {l.product.name}
                    {l.personalization?.names && <small>Names: {l.personalization.names}</small>}
                    {l.personalization?.message && <small>Message: “{l.personalization.message}”</small>}
                  </span>
                  <b>{rupees(l.lineTotal)}</b>
                </li>
              ))}
            </ul>

            {/* Coupon code */}
            <div style={{ display: 'flex', gap: 8, margin: '14px 0 8px' }}>
              <input
                className="input"
                placeholder="Coupon code (e.g. DIWALI10)"
                value={couponInput}
                disabled={couponBusy || !!coupon}
                onChange={(e) => { setCouponInput(e.target.value.toUpperCase()); setCouponErr(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); } }}
              />
              {coupon ? (
                <button type="button" className="sbtn sbtn--line" onClick={() => { setCoupon(null); setCouponInput(''); setCouponErr(''); }}>Remove</button>
              ) : (
                <button type="button" className="sbtn sbtn--line" disabled={couponBusy || !couponInput.trim()} onClick={applyCoupon}>{couponBusy ? '…' : 'Apply'}</button>
              )}
            </div>
            {couponErr && <p className="field-error" style={{ marginBottom: 8 }}>{couponErr}</p>}
            {coupon && <p className="checkout__tax" style={{ color: 'var(--forest)', marginBottom: 8 }}>Coupon <b>{coupon.code}</b> applied — you save {rupees(coupon.discount)}!</p>}

            <dl className="sumlist">
              <div><dt>Subtotal</dt><dd>{rupees(totals.subtotal)}</dd></div>
              {totals.discount > 0 && <div><dt>Discount ({coupon?.code})</dt><dd>−{rupees(totals.discount)}</dd></div>}
              <div>
                <dt>{shippingMethod === 'express' ? 'Express delivery' : 'Delivery'} <small>({shippingMethod === 'express' ? rules.expressEta : rules.eta})</small></dt>
                <dd>{totals.shipping ? rupees(totals.shipping) : 'Free'}</dd>
              </div>
              {totals.codFee > 0 && <div><dt>COD handling fee</dt><dd>{rupees(totals.codFee)}</dd></div>}
              {totals.taxMode === 'exclusive' && totals.gst > 0 && <div><dt>GST</dt><dd>{rupees(totals.gst)}</dd></div>}
              <div className="sumlist__total"><dt>Total</dt><dd>{rupees(totals.total)}</dd></div>
            </dl>
            {totals.taxMode === 'inclusive' && totals.gst > 0 && <p className="checkout__tax">Includes {rupees(totals.gst)} GST.</p>}
            {shippingMethod === 'standard' && totals.shipping > 0 && rules.freeAbove > 0 && (
              <p className="checkout__tax">Add {rupees(Math.max(0, rules.freeAbove - (totals.subtotal - totals.discount)))} more for free delivery.</p>
            )}

            <button className="sbtn sbtn--solid sbtn--block" disabled={busy || (!online && !codOk)}>
              {busy ? 'Placing your order…' : method === 'razorpay' ? `Pay ${rupees(totals.total)}` : `Place order · ${rupees(totals.total)}`}
            </button>
            {formError && <p className="notice notice--err" role="alert">{formError}</p>}
            <p className="checkout__fine">By placing the order you agree to our <Link to="/terms">terms</Link> and <Link to="/returns-refunds">returns policy</Link>.</p>
          </aside>
        </form>
      </main>
      <Footer />
    </>
  );
}
