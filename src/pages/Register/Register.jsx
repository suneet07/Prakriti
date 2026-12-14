// pages/Register/Register.jsx
// -----------------------------------------------------------------------------
// CREATE ACCOUNT PAGE (/register)
//
// Same editorial design language as /login: warm paper, deep forest green,
// Bricolage Grotesque display type, pill inputs/buttons, and a craft story
// panel on the left. Wired to POST /api/auth/register + Google OAuth.
//
// Client review 2026-12-14: the mobile field accepted letters. Now every field
// uses lib/validate.js: phone takes digits only (max 10, numeric keypad),
// name takes letters only, email can't contain spaces, and each field shows
// its error as soon as you leave it.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import { useAuth } from '../../context/AuthContext.jsx';
import { clean, check } from '../../lib/validate.js';
import RotatingBadge from '../../components/Hero/RotatingBadge.jsx';
import '../Login/Login.css';
import './Register.css';

const EASE = [0.22, 1, 0.36, 1];
const GOOGLE_READY = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

const NOTES = [
  'Keep every order and tracking link together',
  'Save your delivery address for faster checkout',
  'Support women-led enterprises with every purchase',
];

const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.2 } },
};
const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: EASE } },
};

/* =============================================================================
   LEFT: craft story panel (reuses .story styles from Login.css)
   ============================================================================= */
function RegisterStory({ reduce }) {
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 80, damping: 20 });
  const sy = useSpring(py, { stiffness: 80, damping: 20 });
  const bgX = useTransform(sx, (v) => v * -18);
  const bgY = useTransform(sy, (v) => v * -18);
  const p1X = useTransform(sx, (v) => v * 34);
  const p1Y = useTransform(sy, (v) => v * 34);
  const p2X = useTransform(sx, (v) => v * 56);
  const p2Y = useTransform(sy, (v) => v * 56);

  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => { px.set(0); py.set(0); };

  return (
    <motion.aside
      className="story story--register"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      initial={reduce ? false : { clipPath: 'inset(0% 0% 100% 0% round 20px)' }}
      animate={{ clipPath: 'inset(0% 0% 0% 0% round 20px)' }}
      transition={{ duration: 1.1, ease: EASE }}
    >
      <motion.div className="story__bg" style={reduce ? undefined : { x: bgX, y: bgY }}>
        <motion.img
          src="/images/artisan-spinning.jpg"
          alt=""
          style={{ objectPosition: '50% 25%' }}
          initial={reduce ? false : { scale: 1.25 }}
          animate={{ scale: 1.06 }}
          transition={{ duration: 2, ease: EASE }}
        />
      </motion.div>
      <div className="story__wash" aria-hidden="true" />

      <motion.figure
        className="print print--1"
        style={reduce ? undefined : { x: p1X, y: p1Y }}
        initial={reduce ? false : { opacity: 0, y: 36, rotate: -9 }}
        animate={{ opacity: 1, y: 0, rotate: -5 }}
        transition={{ duration: 1, ease: EASE, delay: 0.55 }}
      >
        <img src="/images/hands-weaving-basket.jpg" alt="" />
      </motion.figure>
      <motion.figure
        className="print print--2"
        style={reduce ? undefined : { x: p2X, y: p2Y }}
        initial={reduce ? false : { opacity: 0, y: 36, rotate: 11 }}
        animate={{ opacity: 1, y: 0, rotate: 6 }}
        transition={{ duration: 1, ease: EASE, delay: 0.7 }}
      >
        <img src="/images/product-clay-pot.jpg" alt="" />
      </motion.figure>

      <div className="story__badge"><RotatingBadge reduce={reduce} /></div>

      <div className="story__copy">
        <h2 className="story__title">
          {['Made with', 'purpose.'].map((line, i) => (
            <span className="story__word" key={line}>
              <motion.span
                initial={reduce ? false : { y: '110%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 0.95, ease: EASE, delay: 0.4 + i * 0.1 }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h2>
        <ul className="story__benefits">
          {NOTES.map((n, i) => (
            <motion.li
              key={n}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE, delay: 0.75 + i * 0.08 }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 10.5 8.5 14 15 6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {n}
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.aside>
  );
}

/* Text field with label above and inline error below. */
function Field({ id, label, error, aside, hint, children }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <div className="field__top">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <motion.div
        className="field__control"
        key={error || 'ok'}
        animate={error ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
        transition={{ duration: 0.4 }}
      >
        {children}
      </motion.div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            id={`${id}-error`}
            className="field__error"
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            {error}
          </motion.p>
        ) : hint ? (
          <p className="register__hint">{hint}</p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

const GoogleG = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="google__g">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

function GoogleButtonView({ variants, busy, error, onClick }) {
  return (
    <motion.div variants={variants}>
      <motion.button type="button" className="google" onClick={onClick} disabled={busy} whileTap={{ scale: 0.98 }} aria-busy={busy}>
        <GoogleG />
        {busy ? 'Creating your account…' : 'Continue with Google'}
      </motion.button>
      {error && <p className="google__error" role="alert">{error}</p>}
    </motion.div>
  );
}

function GoogleButtonLive({ variants, nextUrl }) {
  const { signInWithGoogleCode } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = useGoogleLogin({
    flow: 'auth-code',
    onSuccess: async ({ code }) => {
      try {
        await signInWithGoogleCode(code);
        navigate(nextUrl, { replace: true });
      } catch (err) {
        setError(err.message);
        setBusy(false);
      }
    },
    onError: () => { setError('Google sign-in was cancelled or failed.'); setBusy(false); },
    onNonOAuthError: () => setBusy(false),
  });

  const onClick = () => { setError(''); setBusy(true); start(); };
  return <GoogleButtonView variants={variants} busy={busy} error={error} onClick={onClick} />;
}

function GoogleButtonUnconfigured({ variants }) {
  const [error, setError] = useState('');
  const onClick = () => setError('Google sign-in is not set up yet: add VITE_GOOGLE_CLIENT_ID to .env.');
  return <GoogleButtonView variants={variants} busy={false} error={error} onClick={onClick} />;
}

function GoogleButton(props) {
  return GOOGLE_READY ? <GoogleButtonLive {...props} /> : <GoogleButtonUnconfigured {...props} />;
}

/* =============================================================================
   CREATE ACCOUNT PAGE
   ============================================================================= */
export default function Register() {
  const reduce = useReducedMotion();
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const rawNext = params.get('next') || '/';
  const nextUrl = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  useEffect(() => { document.title = 'Create an account | Prakritik'; }, []);
  useEffect(() => { if (user) navigate(nextUrl, { replace: true }); }, [user, navigate, nextUrl]);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success'

  const clearFieldError = (key) => {
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    if (serverError) setServerError('');
  };

  // Show a field's error when the visitor leaves it (not only on submit).
  const blurCheck = (key, msg) => { if (msg) setErrors((x) => ({ ...x, [key]: msg })); };

  const onSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();

    // Same rules as the blur checks below (lib/validate.js).
    const rules = {
      name: check.name(cleanName, 'Full name'),
      email: check.email(cleanEmail),
      phone: check.phone(cleanPhone, { optional: true }),
      password: password.length < 8 ? 'Use at least 8 characters.' : '',
    };
    Object.entries(rules).forEach(([k, msg]) => { if (msg) next[k] = msg; });

    setErrors(next);
    setServerError('');
    if (Object.keys(next).length) return;

    setStatus('loading');
    try {
      await register({ name: cleanName, email: cleanEmail, phone: cleanPhone, password });
      setStatus('success');
      navigate(nextUrl, { replace: true });
    } catch (err) {
      setStatus('idle');
      if (err.details) setErrors(err.details);
      setServerError(err.message || 'Could not create your account. Please try again.');
    }
  };

  return (
    <main className="login register">
      <div className="container login__grid">
        <RegisterStory reduce={reduce} />

        <section className="login__panel" aria-labelledby="register-title">
          <motion.div className="login__inner" variants={list} initial={reduce ? false : 'hidden'} animate="show">
            <motion.h1 id="register-title" className="login__title" variants={item}>
              Create your account
            </motion.h1>
            <motion.p className="login__sub register__sub" variants={item}>
              Track orders, save delivery addresses and check out faster.
            </motion.p>

            <motion.form className="form register__form" onSubmit={onSubmit} noValidate variants={item}>
              <div className="form__fields register__fields">
                <Field id="reg-name" label="Full name" error={errors.name}>
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    maxLength={60}
                    onChange={(e) => { setName(clean.name(e.target.value)); clearFieldError('name'); }}
                    onBlur={() => blurCheck('name', name && check.name(name, 'Full name'))}
                    aria-invalid={!!errors.name}
                    aria-describedby={errors.name ? 'reg-name-error' : undefined}
                  />
                </Field>

                <Field id="reg-email" label="Email address" error={errors.email}>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => { setEmail(clean.email(e.target.value)); clearFieldError('email'); }}
                    onBlur={() => blurCheck('email', email && check.email(email))}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'reg-email-error' : undefined}
                  />
                </Field>

                <Field
                  id="reg-phone"
                  label="Mobile number"
                  aside={<span className="register__opt">Optional</span>}
                  error={errors.phone}
                >
                  <input
                    id="reg-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="10-digit mobile"
                    pattern="[6-9][0-9]{9}"
                    value={phone}
                    onChange={(e) => { setPhone(clean.phone(e.target.value)); clearFieldError('phone'); }}
                    onBlur={() => blurCheck('phone', check.phone(phone, { optional: true }))}
                    aria-invalid={!!errors.phone}
                    aria-describedby={errors.phone ? 'reg-phone-error' : undefined}
                  />
                </Field>

                <Field
                  id="reg-password"
                  label="Password"
                  error={errors.password}
                  hint="At least 8 characters."
                >
                  <input
                    id="reg-password"
                    className="register__pw"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Choose a password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); clearFieldError('password'); }}
                    onBlur={() => blurCheck('password', password && password.length < 8 ? 'Use at least 8 characters.' : '')}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'reg-password-error' : undefined}
                  />
                  <button
                    type="button"
                    className="field__reveal"
                    onClick={() => setShowPw((v) => !v)}
                    aria-pressed={showPw}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    {showPw ? 'Hide' : 'Show'}
                  </button>
                </Field>
              </div>

              {serverError && !Object.keys(errors).length && (
                <p className="google__error" role="alert">{serverError}</p>
              )}

              <motion.button
                type="submit"
                className={`submit submit--${status}`}
                disabled={status === 'loading' || status === 'success'}
                whileTap={{ scale: 0.98 }}
              >
                <AnimatePresence mode="wait" initial={false}>
                  {status === 'loading' && (
                    <motion.span
                      key="l"
                      className="submit__spinner"
                      aria-label="Creating account"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                    />
                  )}
                  {status === 'success' && (
                    <motion.span
                      key="s"
                      className="submit__label"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M5 10.5 8.5 14 15 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      Account created
                    </motion.span>
                  )}
                  {status === 'idle' && (
                    <motion.span
                      key="i"
                      className="submit__label"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                    >
                      Create account
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.form>

            <motion.div className="divider register__divider" variants={item}><span>or</span></motion.div>

            <GoogleButton variants={item} nextUrl={nextUrl} />

            <motion.p className="login__switch" variants={item}>
              Already have an account? <Link className="link link--strong" to={nextUrl !== '/' ? `/login?next=${encodeURIComponent(nextUrl)}` : '/login'}>Log in</Link>
            </motion.p>

            <motion.p className="login__legal" variants={item}>
              By creating an account you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.
            </motion.p>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
