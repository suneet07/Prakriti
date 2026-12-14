// components/Footer/Footer.jsx
// -----------------------------------------------------------------------------
// Site footer (deep forest).
//
//  Prakritik (wordmark)      Shop | Help | Legal | More columns
//  tagline + contact
//  ───────────────────────────────────────────────────────────────────
//  An initiative of Sarvpriye Foundation       © 2026    [Back to top ↑]
//
// Client review 2026-12-14 ("so much empty space on the footer", "mobile
// footer is still off"): the giant centred wordmark row is gone; the
// wordmark now sits at a normal size above the tagline, beside the link
// columns, so the footer is about half as tall. On phones the links are a
// tidy 2-column grid and the bottom bar is stacked and centred.
// The scroll "slide" of the content was removed too (it pushed the content
// off its grid on phones).
//
// Animation: wordmark letters rise out of a mask the first time it is seen.
// -----------------------------------------------------------------------------
import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { Link } from 'react-router-dom';
import { useLenis } from '../../hooks/useLenis.jsx';
import { EASE } from '../shared/motionKit.jsx';
import { FOOTER } from '../../data/homeContent.js';
import { useSite } from '../../context/SiteContext.jsx';
import './Footer.css';

const MENU_COLS = [
  ['footer_shop', 'Shop'],
  ['footer_service', 'Help'],
  ['footer_others', 'Legal'],
  ['footer_sitemap', 'More'],
];

export default function Footer() {
  const { site } = useSite();
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const ref = useRef(null);
  const markRef = useRef(null);
  const markIn = useInView(markRef, { once: true, margin: '0px 0px -5% 0px' });

  // Smooth in-page links (same behaviour as the navbar).
  const go = (e, href) => {
    if (!href.startsWith('#') || href === '#') return;
    const target = document.querySelector(href);
    if (!target) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { offset: -96 }) // -96: clear the sticky navbar (76px) + 20px;
    else target.scrollIntoView({ behavior: 'smooth' });
  };
  const toTop = () => (lenis ? lenis.scrollTo(0) : window.scrollTo({ top: 0, behavior: 'smooth' }));

  const letters = (site?.settings?.general?.siteName || 'Prakritik').split('');
  const hf = site?.settings?.headerFooter;
  const ct = site?.settings?.contact;
  const menuCols = MENU_COLS
    .map(([key, title]) => ({
      title,
      links: (site?.menus?.[key] || []).map((m) => ({ label: m.title, href: m.url === '#about' || m.url === '/#about' ? '/about' : m.url })),
    }))
    .filter((c) => c.links.length > 0);
  const columns = menuCols.length >= 2 ? menuCols : FOOTER.columns;
  const socials = ct
    ? [
        ['Instagram', ct.instagram],
        ['Facebook', ct.facebook],
        ['YouTube', ct.youtube],
        ['LinkedIn', ct.linkedin],
        ['Twitter', ct.twitter],
        ['Pinterest', ct.pinterest],
      ].filter(([, url]) => url)
    : [];

  return (
    <footer ref={ref} className="footer">
      <div className="container footer__inner">
        {/* ---------- Top: tagline + link columns ---------- */}
        <div className="footer__top">
          <div className="footer__brand">
            {/* Wordmark */}
            <p ref={markRef} className="footer__mark" aria-label={site?.settings?.general?.siteName || 'Prakritik'}>
              {letters.map((ch, i) => (
                <span className="footer__mark-m" key={i} aria-hidden="true">
                  <motion.span
                    initial={reduce ? false : { y: '105%' }}
                    animate={markIn || reduce ? { y: '0%' } : undefined}
                    transition={{ duration: 1.1, ease: EASE, delay: i * 0.05 }}
                  >
                    {ch}
                  </motion.span>
                </span>
              ))}
            </p>

            <p className="footer__tagline">
              {hf?.footerAbout ? hf.footerAbout : <>Products with Purpose.<br /><span>Livelihoods with Dignity.</span></>}
            </p>
            {(ct?.phone || ct?.email || socials.length > 0) && (
              <p className="footer__contact">
                {ct?.phone && <a href={`tel:${ct.phone}`}>{ct.phone}</a>}
                {ct?.email && <a href={`mailto:${ct.email}`}>{ct.email}</a>}
                {socials.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer">{label}</a>)}
              </p>
            )}
          </div>

          <nav className="footer__cols" aria-label="Footer">
            {columns.map((col) => (
              <div key={col.title} className="footer__col">
                <p className="footer__col-title">{col.title}</p>
                <ul>
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {l.href.startsWith('/') ? (
                        <Link to={l.href}>{l.label}</Link>
                      ) : (
                        <a href={l.href} onClick={(e) => go(e, l.href)}>{l.label}</a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* ---------- Bottom bar ---------- */}
        <div className="footer__bottom">
          <p>{FOOTER.initiative}</p>
          <p>{hf?.copyright || `© ${new Date().getFullYear()} Prakritik. All rights reserved.`}</p>
          <button type="button" className="footer__top-btn" onClick={toTop}>
            Back to top
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M10 16V4M5 8.5 10 4l5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </footer>
  );
}
