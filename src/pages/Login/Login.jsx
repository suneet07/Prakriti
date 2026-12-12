// pages/Login/Login.jsx
// -----------------------------------------------------------------------------
// CUSTOMER LOGIN PAGE (/login)
//
// Layout (desktop): two halves under the navbar.
//   ┌──────────────────────────────┬──────────────────────────────┐
//   │  photo story panel           │  Log in to your account      │
//   │  (weaver photo, green wash,  │  [ Password | Email OTP ]    │
//   │   floating prints, badge)    │  Email or mobile number      │
//   │                              │  Password            Show    │
//   │  Welcome back.               │  [x] Remember me   Forgot?   │
//   │  3 account benefits          │  [        Log in        ]    │
//   │                              │  ─────────── or ──────────   │
//   │                              │  [  Continue with Google  ]  │
//   └──────────────────────────────┴──────────────────────────────┘
//
// Features kept from the current site: Password / Email OTP toggle, email or
// mobile login, show/hide password, remember me, forgot password, Google
// sign-in, create-account link, welcome panel with benefits.
//
// FRONTEND ONLY for now. Every place that should talk to the Express API is
// marked "API:" with the endpoint we expect to build. Until then the submit
// handlers just wait ~1s (fakeRequest) so the loading/success states can be seen.
// -----------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../../context/AuthContext.jsx';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';
import RotatingBadge from '../../components/Hero/RotatingBadge.jsx';
import './Login.css';

const EASE = [0.22, 1, 0.36, 1];

// Simple client-side checks (the server must validate again).
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MOBILE_RE = /^(\+91[\s-]?)?[6-9]\d{9}$/; // Indian 10-digit mobile, optional +91
const OTP_LENGTH = 6;
const RESEND_SECONDS = 30;

// Stand-in for fetch() until the backend exists.
const fakeRequest = (ms = 1100) => new Promise((r) => setTimeout(r, ms));

const BENEFITS = [
  'Track every order in one place',
  'Save addresses for faster checkout',
  'Sign in with an email code or Google, no password needed',
];

/* Stagger container + item variants for the form column's entry animation. */
const list = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.25 } },
};
const item = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
};

/* =============================================================================
   LEFT: photo story panel
   Floating prints follow the pointer a little (depth), using motion values so
   React does not re-render on every mouse move.
   ============================================================================= */
function StoryPanel({ reduce }) {
  const px = useMotionValue(0); // pointer x, -0.5 .. 0.5 across the panel
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 80, damping: 20 });
  const sy = useSpring(py, { stiffness: 80, damping: 20 });
  // Each layer moves a different distance = parallax depth.
  const bgX = useTransform(sx, (v) => v * -18);
  const bgY = useTransform(sy, (v) => v * -18);
  const p1X = useTransform(sx, (v) => v * 36);
  const p1Y = useTransform(sy, (v) => v * 36);
  const p2X = useTransform(sx, (v) => v * 60);
  const p2Y = useTransform(sy, (v) => v * 60);

  const onMove = (e) => {
    if (reduce) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
  };
  const onLeave = () => { px.set(0); py.set(0); };

  return (
    <motion.aside
      className="story"
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      initial={reduce ? false : { clipPath: 'inset(0% 0% 100% 0% round 20px)' }}
      animate={{ clipPath: 'inset(0% 0% 0% 0% round 20px)' }}
      transition={{ duration: 1.2, ease: EASE }}
    >
      {/* Background photo (slow zoom-out on load + pointer drift) */}
      <motion.div className="story__bg" style={reduce ? undefined : { x: bgX, y: bgY }}>
        <motion.img
          src="/images/weaver-loom.jpg"
          alt=""
          initial={reduce ? false : { scale: 1.3 }}
          animate={{ scale: 1.08 }}
          transition={{ duration: 2.2, ease: EASE }}
        />
      </motion.div>
      {/* Forest-green wash so white text always reads on the photo */}
      <div className="story__wash" aria-hidden="true" />

      {/* Two small "prints" floating over the photo */}
      <motion.figure className="print print--1" style={reduce ? undefined : { x: p1X, y: p1Y }}
        initial={reduce ? false : { opacity: 0, y: 40, rotate: -10 }}
        animate={{ opacity: 1, y: 0, rotate: -6 }}
        transition={{ duration: 1, ease: EASE, delay: 0.6 }}
      >
        <img src="/images/pottery-painter.jpg" alt="" />
      </motion.figure>
      <motion.figure className="print print--2" style={reduce ? undefined : { x: p2X, y: p2Y }}
        initial={reduce ? false : { opacity: 0, y: 40, rotate: 12 }}
        animate={{ opacity: 1, y: 0, rotate: 7 }}
        transition={{ duration: 1, ease: EASE, delay: 0.75 }}
      >
        <img src="/images/baskets-wall.jpg" alt="" />
      </motion.figure>

      <div className="story__badge"><RotatingBadge reduce={reduce} /></div>

      {/* Copy, bottom-left */}
      <div className="story__copy">
        <h2 className="story__title">
          {['Welcome', 'back.'].map((w, i) => (
            <span className="story__word" key={w}>
              <motion.span
                initial={reduce ? false : { y: '110%' }}
                animate={{ y: '0%' }}
                transition={{ duration: 1, ease: EASE, delay: 0.45 + i * 0.1 }}
              >
                {w}
              </motion.span>
            </span>
          ))}
        </h2>
        <ul className="story__benefits">
          {BENEFITS.map((b, i) => (
            <motion.li
              key={b}
              initial={reduce ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: EASE, delay: 0.8 + i * 0.08 }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M5 10.5 8.5 14 15 6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {b}
            </motion.li>
          ))}
        </ul>
      </div>
    </motion.aside>
  );
}

/* =============================================================================
   Small form building blocks
   ============================================================================= */

/* Text input with label ABOVE and error text BELOW (shakes when an error appears). */
function Field({ id, label, error, children, aside }) {
  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <div className="field__top">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <motion.div
        className="field__control"
        key={error || 'ok'}  /* re-mount on a new error so the shake replays */
        animate={error ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
        transition={{ duration: 0.4 }}
      >
        {children}
      </motion.div>
      <AnimatePresence initial={false}>
        {error && (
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
        )}
      </AnimatePresence>
    </div>
  );
}

/* Six single-digit boxes for the email code. Typing moves to the next box,
   Backspace goes back, and pasting a full code fills every box. */
function OtpInput({ value, onChange, invalid }) {
  const refs = useRef([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] || '');

  const setAt = (i, d) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join(''));
  };

  return (
    <div className="otp" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          className={`otp__box${invalid ? ' otp__box--error' : ''}`}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={d}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, v);
            if (v && i < OTP_LENGTH - 1) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            const code = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
            if (!code) return;
            e.preventDefault();
            onChange(code);
            refs.current[Math.min(code.length, OTP_LENGTH - 1)]?.focus();
          }}
        />
      ))}
    </div>
  );
}

/* Primary submit button with idle / loading / success states. */
function SubmitButton({ status, children }) {
  return (
    <motion.button
      type="submit"
      className={`submit submit--${status}`}
      disabled={status === 'loading' || status === 'success'}
      whileTap={{ scale: 0.98 }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {status === 'loading' && (
          <motion.span key="l" className="submit__spinner" aria-label="Signing in"
            initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} />
        )}
        {status === 'success' && (
          <motion.span key="s" className="submit__label"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.5 8.5 14 15 6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            Signed in
          </motion.span>
        )}
        {status === 'idle' && (
          <motion.span key="i" className="submit__label"
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

/* Google's multi-colour "G" (official brand colours). */
const GoogleG = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className="google__g">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

/* -----------------------------------------------------------------------------
   <GoogleButton>: real Google sign-in (keeps our own button design).
   1. Click opens Google's account popup (authorization-code flow).
   2. Google returns a one-time code; AuthContext POSTs it to /api/auth/google.
   3. The server verifies it with Google and sets the session cookie.
   4. We go back to the home page, signed in.
   If VITE_GOOGLE_CLIENT_ID is not set yet, the button explains that instead.
----------------------------------------------------------------------------- */
const GOOGLE_READY = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID);

/* The button itself (pure UI). Shared by the live and the 'not set up' versions. */
function GoogleButtonView({ variants, busy, error, onClick }) {
  return (
    <motion.div variants={variants}>
      <motion.button type="button" className="google" onClick={onClick} disabled={busy} whileTap={{ scale: 0.98 }} aria-busy={busy}>
        <GoogleG />
        {busy ? 'Signing you in…' : 'Continue with Google'}
      </motion.button>
      {error && <p className="google__error" role="alert">{error}</p>}
    </motion.div>
  );
}

/* Live version: only mounted when a client ID exists, because Google's script
   throws (and blanks the page) if useGoogleLogin runs with an empty ID. */
function GoogleButtonLive({ variants, nextUrl }) {
  const { signInWithGoogleCode } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // 'auth-code' flow: Google gives us a one-time code in a popup; the server
  // swaps it for the user's verified profile (the secret never touches the browser).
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
    onNonOAuthError: () => setBusy(false), // popup closed / blocked
  });

  const onClick = () => { setError(''); setBusy(true); start(); };
  return <GoogleButtonView variants={variants} busy={busy} error={error} onClick={onClick} />;
}

/* Fallback while VITE_GOOGLE_CLIENT_ID is missing: same look, explains the setup. */
function GoogleButtonUnconfigured({ variants }) {
  const [error, setError] = useState('');
  const onClick = () => setError('Google sign-in is not set up yet: add VITE_GOOGLE_CLIENT_ID to .env (see README).');
  return <GoogleButtonView variants={variants} busy={false} error={error} onClick={onClick} />;
}

function GoogleButton(props) {
  return GOOGLE_READY ? <GoogleButtonLive {...props} /> : <GoogleButtonUnconfigured {...props} />;
}

/* =============================================================================
   LOGIN PAGE
   ============================================================================= */
export default function Login() {
  const reduce = useReducedMotion();
  const { user, signInWithPassword } = useAuth();
  const goTo = useNavigate();
  const [params] = useSearchParams();
  const rawNext = params.get('next') || '/';
  const nextUrl = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';
  // Already signed in (or just signed in with Google)? Return to destination.
  useEffect(() => { if (user) goTo(nextUrl, { replace: true }); }, [user, goTo, nextUrl]);

  const [mode, setMode] = useState('password'); // 'password' | 'otp'
  const [status, setStatus] = useState('idle'); // 'idle' | 'loading' | 'success'
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState(''); // 'not connected yet' message

  // Password mode
  const [identifier, setIdentifier] = useState(''); // email OR mobile
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);

  // OTP mode
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);

  // Count down the "Resend code" timer once a code has been sent.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const switchMode = (m) => {
    setMode(m);
    setErrors({});
    setNotice('');
    setStatus('idle');
  };

  /* ---------- Password login ---------- */
  const submitPassword = async () => {
    const next = {};
    const id = identifier.trim();
    if (!id) next.identifier = 'Enter your email or mobile number.';
    else if (!EMAIL_RE.test(id) && !MOBILE_RE.test(id.replace(/\s/g, '')))
      next.identifier = 'That doesn’t look like an email or a 10-digit mobile number.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setStatus('loading');
    setNotice('');
    try {
      await signInWithPassword({ identifier: id, password });
      setStatus('success');
      goTo(nextUrl, { replace: true });
    } catch (err) {
      setStatus('idle');
      setNotice(err.message || 'Incorrect email/mobile or password.');
    }
  };

  /* ---------- Email OTP: step 1 (send) and step 2 (verify) ---------- */
  const sendCode = async () => {
    if (!EMAIL_RE.test(email.trim())) {
      setErrors({ email: 'Enter a valid email address.' });
      return;
    }
    setErrors({});
    setStatus('loading');
    // API: POST /api/auth/otp/send  { email }
    // Not wired to the backend yet: say so instead of pretending a code was sent.
    await fakeRequest(500);
    setStatus('idle');
    setNotice('Email sign-in isn’t connected yet. Please use Continue with Google below.');
  };

  const verifyCode = async () => {
    if (otp.length !== OTP_LENGTH) {
      setErrors({ otp: `Enter the ${OTP_LENGTH}-digit code from your email.` });
      return;
    }
    setErrors({});
    setStatus('loading');
    // API: POST /api/auth/otp/verify  { email, code: otp }
    await fakeRequest();
    setStatus('success');
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (mode === 'password') submitPassword();
    else if (!otpSent) sendCode();
    else verifyCode();
  };

  return (
    <main className="login">
      <div className="container login__grid">
        <StoryPanel reduce={reduce} />

        {/* ================= RIGHT: form ================= */}
        <section className="login__panel" aria-labelledby="login-title">
          <motion.div className="login__inner" variants={list} initial={reduce ? false : 'hidden'} animate="show">
            <motion.h1 id="login-title" className="login__title" variants={item}>
              Log in to your account
            </motion.h1>
            <motion.p className="login__sub" variants={item}>
              Use your email or registered mobile number.
            </motion.p>

            {/* Password / Email OTP switch. The green pill slides between
                the two options (shared layoutId = animated position). */}
            <motion.div className="switch" role="tablist" aria-label="Sign-in method" variants={item}>
              {[
                { id: 'password', label: 'Password' },
                { id: 'otp', label: 'Email code' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === t.id}
                  className={`switch__btn${mode === t.id ? ' is-active' : ''}`}
                  onClick={() => switchMode(t.id)}
                >
                  {mode === t.id && (
                    <motion.span layoutId="switch-pill" className="switch__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                  )}
                  <span className="switch__text">{t.label}</span>
                </button>
              ))}
            </motion.div>

            <motion.form className="form" onSubmit={onSubmit} noValidate variants={item}>
              {/* The two modes cross-fade and slide when switching. */}
              <AnimatePresence mode="wait" initial={false}>
                {mode === 'password' ? (
                  <motion.div
                    key="pw"
                    className="form__fields"
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <Field id="identifier" label="Email or mobile number" error={errors.identifier}>
                      <input
                        id="identifier"
                        type="text"
                        inputMode="email"
                        autoComplete="username"
                        placeholder="you@example.com or 98765 43210"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        aria-invalid={!!errors.identifier}
                        aria-describedby={errors.identifier ? 'identifier-error' : undefined}
                      />
                    </Field>

                    <Field
                      id="password"
                      label="Password"
                      error={errors.password}
                      aside={<a className="link" href="#forgot">Forgot password?</a> /* API: /forgot-password page */}
                    >
                      <input
                        id="password"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!errors.password}
                        aria-describedby={errors.password ? 'password-error' : undefined}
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

                    {/* Custom checkbox: real <input> stays for keyboard + screen readers. */}
                    <label className="check">
                      <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                      <span className="check__box" aria-hidden="true">
                        <svg viewBox="0 0 20 20"><path d="M5 10.5 8.5 14 15 6.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </span>
                      Keep me signed in
                    </label>
                  </motion.div>
                ) : (
                  <motion.div
                    key="otp"
                    className="form__fields"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -24 }}
                    transition={{ duration: 0.35, ease: EASE }}
                  >
                    <Field
                      id="email"
                      label="Email address"
                      error={errors.email}
                      aside={otpSent && (
                        <button type="button" className="link" onClick={() => { setOtpSent(false); setOtp(''); setErrors({}); }}>
                          Change
                        </button>
                      )}
                    >
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        value={email}
                        readOnly={otpSent}
                        onChange={(e) => setEmail(e.target.value)}
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? 'email-error' : undefined}
                      />
                    </Field>

                    {/* Step 2 appears once the code is sent. */}
                    <AnimatePresence initial={false}>
                      {otpSent && (
                        <motion.div
                          className="otp-step"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.45, ease: EASE }}
                        >
                          <div className="field__top">
                            <span className="otp-step__label">Enter the 6-digit code we sent</span>
                            <button type="button" className="link" disabled={resendIn > 0} onClick={sendCode}>
                              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                            </button>
                          </div>
                          <OtpInput value={otp} onChange={setOtp} invalid={!!errors.otp} />
                          {errors.otp && <p className="field__error" role="alert">{errors.otp}</p>}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {!otpSent && <p className="form__hint">We’ll email you a one-time code. No password needed.</p>}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Shown while email / OTP sign-in has no backend yet. */}
              {notice && <p className="google__error" role="status">{notice}</p>}

              <SubmitButton status={status}>
                {mode === 'password' ? 'Log in' : otpSent ? 'Verify and log in' : 'Send code'}
              </SubmitButton>
            </motion.form>

            <motion.div className="divider" variants={item}><span>or</span></motion.div>

            {/* Real Google sign-in: see <GoogleButton> above and server/src/routes/auth.js */}
            <GoogleButton variants={item} nextUrl={nextUrl} />

            <motion.p className="login__switch" variants={item}>
              New to Prakritik? <Link className="link link--strong" to={nextUrl !== '/' ? `/register?next=${encodeURIComponent(nextUrl)}` : '/register'}>Create an account</Link>
            </motion.p>

            <motion.p className="login__legal" variants={item}>
              By continuing you agree to our <Link to="/terms">Terms</Link> and <Link to="/privacy-policy">Privacy Policy</Link>.
            </motion.p>
          </motion.div>
        </section>
      </div>
    </main>
  );
}
