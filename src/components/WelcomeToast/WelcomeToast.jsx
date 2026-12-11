// -----------------------------------------------------------------------------
// WelcomeToast: small "Welcome, <name>" card shown for a few seconds right after
// a fresh Google sign-in, so it's obvious the login worked.
// The AuthContext sets `welcome` on sign-in; this component clears it again.
// -----------------------------------------------------------------------------
import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext.jsx';
import './WelcomeToast.css';

const SHOW_MS = 4500;

export default function WelcomeToast() {
  const { welcome, dismissWelcome } = useAuth();

  // Auto-hide after a few seconds.
  useEffect(() => {
    if (!welcome) return undefined;
    const t = setTimeout(dismissWelcome, SHOW_MS);
    return () => clearTimeout(t);
  }, [welcome]); // eslint-disable-line react-hooks/exhaustive-deps

  const first = welcome?.name?.split(' ')[0] || welcome?.email || '';

  return (
    <AnimatePresence>
      {welcome && (
        <motion.div
          className="toast"
          role="status"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          {welcome.picture ? (
            <img className="toast__pic" src={welcome.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="toast__pic toast__pic--initial">{first.charAt(0).toUpperCase()}</span>
          )}
          <div>
            <p className="toast__title">Welcome, {first}!</p>
            <p className="toast__sub">You’re signed in with Google.</p>
          </div>
          <button type="button" className="toast__close" onClick={dismissWelcome} aria-label="Dismiss">×</button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
