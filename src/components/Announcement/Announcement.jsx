// components/Announcement/Announcement.jsx
// -----------------------------------------------------------------------------
// Thin forest-green strip above the navbar that rotates through short store
// messages (from the existing store's settings). It scrolls away with the
// page; the navbar stays sticky below it. Can be closed for the session.
// -----------------------------------------------------------------------------
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useSite } from '../../context/SiteContext.jsx';
import { SHIPPING } from '../../lib/pricing.js';
import './Announcement.css';

const MESSAGES = [
  `Free delivery on orders above ₹${SHIPPING.freeAbove}`,
  'Handcrafted gifts from women-led enterprises',
  'Complimentary gift wrap on every order',
  'Cash on Delivery available across India',
];

export default function Announcement() {
  const { site, rules } = useSite();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const [closed, setClosed] = useState(() => sessionStorage.getItem('prk_announce_closed') === '1');

  const hf = site?.settings?.headerFooter;
  const customMsgs = hf?.announcements
    ? hf.announcements.split('|').map((s) => s.trim()).filter(Boolean)
    : [];
  const messages = customMsgs.length
    ? customMsgs
    : [`Free delivery on orders above ₹${rules.freeAbove || SHIPPING.freeAbove}`, ...MESSAGES.slice(1)];

  useEffect(() => {
    if (closed || reduce || messages.length <= 1) return undefined;
    const t = setInterval(() => setI((n) => (n + 1) % messages.length), 4000);
    return () => clearInterval(t);
  }, [closed, reduce, messages.length]);

  if (closed || hf?.announcementOn === false) return null;
  const msg = messages[i % messages.length];
  return (
    <div className="announce" role="region" aria-label="Store announcements">
      <AnimatePresence mode="wait">
        <motion.p
          key={i % messages.length}
          className="announce__msg"
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -14, opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          {msg}
          {hf?.announcementCtaText && hf?.announcementCtaUrl && (
            <>
              {' · '}
              {hf.announcementCtaUrl.startsWith('/') ? (
                <Link to={hf.announcementCtaUrl} style={{ textDecoration: 'underline', fontWeight: 600 }}>{hf.announcementCtaText}</Link>
              ) : (
                <a href={hf.announcementCtaUrl} style={{ textDecoration: 'underline', fontWeight: 600 }}>{hf.announcementCtaText}</a>
              )}
            </>
          )}
        </motion.p>
      </AnimatePresence>
      <button
        type="button"
        className="announce__close"
        aria-label="Hide announcements"
        onClick={() => { sessionStorage.setItem('prk_announce_closed', '1'); setClosed(true); }}
      >
        ×
      </button>
    </div>
  );
}
