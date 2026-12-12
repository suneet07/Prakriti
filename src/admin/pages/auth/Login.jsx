// admin/pages/Login.jsx
// -----------------------------------------------------------------------------
// Admin sign-in. POSTs email + password by AJAX; the server starts a session
// (httpOnly cookie) and the panel opens without a page reload.
// -----------------------------------------------------------------------------
import { useState } from 'react';
import Icon from '../../components/Icon.jsx';
import { Sprout } from '../../components/Layout.jsx';
import { Button, Field } from '../../components/ui.jsx';
import { useAdminAuth } from '../../context/AdminAuth.jsx';
import { FoldedTextiles, CoiledBasket } from '../../../components/art/CraftArt.jsx';

export default function Login({ theme, toggleTheme }) {
  const { login } = useAdminAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password, remember); // AdminApp redirects once staff is set
    } catch (ex) {
      setError(ex.message);
      setBusy(false);
    }
  };

  return (
    <div className="a-login">
      {/* Left: storefront-themed craft panel */}
      <aside className="a-login__art" aria-hidden="true">
        <div className="a-login__brand">
          <Sprout />
          <div>
            <b>Prakritik</b>
            <small>Admin · Sarvpriye Foundation</small>
          </div>
        </div>
        <div className="a-login__quote">
          <p>Products with <em>purpose.</em><br />Livelihoods with dignity.</p>
          <small>Orders, catalogue, Razorpay payments, Shiprocket dispatch and storefront content — all in one place.</small>
        </div>
        <div className="a-login__tiles">
          <div className="a-login__tile"><FoldedTextiles /></div>
          <div className="a-login__tile"><CoiledBasket /></div>
        </div>
      </aside>

      <main className="a-login__main">
        <button type="button" className="a-iconbtn a-login__theme" onClick={toggleTheme} aria-label="Switch theme"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
        <form className="a-login__form" onSubmit={submit} noValidate>
          <h1>Welcome back</h1>
          <p className="a-muted">Sign in to manage orders, products and shipping.</p>

          {error && <div className="a-note a-note--bad" role="alert"><Icon name="alert" /><span>{error}</span></div>}

          <Field label="Email">
            <input className="a-input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </Field>
          <Field label="Password">
            <div className="a-input-wrap">
              <input className="a-input" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <button type="button" className="a-input-wrap__btn" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}><Icon name={show ? 'eyeOff' : 'eye'} size={16} /></button>
            </div>
          </Field>
          <label className="a-check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in for 7 days</label>

          <Button tone="primary" type="submit" className="a-btn--block" loading={busy} disabled={!email || !password}>Sign in</Button>
          <p className="a-login__foot"><Icon name="lock" size={14} /> Secure session · 5 wrong tries locks the account for 15 minutes</p>
          <a className="a-login__back" href="/">← Back to the store</a>
        </form>
      </main>
    </div>
  );
}
