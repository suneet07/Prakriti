// components/Navbar/Navbar.jsx
// -----------------------------------------------------------------------------
// Top navigation.
//  - Left: logo placeholder. Centre: nav links (Shop Products has a category
//    dropdown). Right: search, account, My Cart (count badge).
//  - Sticky: always stays at the top while scrolling (client asked 2026-12-14;
//    it used to hide when scrolling down). Solid background + soft shadow
//    once the page has scrolled.
//  - Below 960px the links collapse into a full-screen menu (burger button).
//  - Client review 2026-12-14:
//      * the Shop Products dropdown now closes the moment a link is clicked or
//        the page changes (it used to stay open because the mouse was still
//        hovering it);
//      * the mobile menu was rebuilt: white sheet, tidy list with dividers,
//        categories as real links, account links readable.
//  - Anchor links scroll smoothly through lenis.scrollTo().
// -----------------------------------------------------------------------------
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Logo from '../Logo/Logo.jsx';
import { useLenis, useLenisScroll } from '../../hooks/useLenis.jsx';
import { NAV_LINKS } from '../../data/heroContent.js';
import { useCatalog } from '../../context/CatalogContext.jsx'; // categories from the admin panel
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';
import './Navbar.css';

/* Menus saved in the admin before 2026-12-14 still point at the old home
   section (#about); send them to the About page instead. */
const fixAbout = (url) => (url === '#about' || url === '/#about' ? '/about' : url);

export default function Navbar() {
  const { categories: CATEGORIES } = useCatalog();
  const { site } = useSite();
  const navLinks = site?.menus?.header_main?.length
    ? site.menus.header_main.map((m) => ({ label: m.title, href: fixAbout(m.url), hasMenu: m.url === '/shop' || m.url === '#shop' }))
    : NAV_LINKS;
  // Live cart count (product cards call addItem in CartContext).
  const { count: cartCount, openCart } = useCart();
  // Signed-in user (null when signed out) + sign out, from AuthContext.
  const { user, signOut } = useAuth();
  const [acctOpen, setAcctOpen] = useState(false); // account menu open?
  const lenis = useLenis();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [hidden, setHidden] = useState(false);     // slid up out of view?
  const [scrolled, setScrolled] = useState(false); // past the top? (adds border)
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu open?
  const [ddOpen, setDdOpen] = useState(false);     // desktop "Shop Products" dropdown open?
  const { search } = useLocation();

  // Any page change closes every menu and drops focus from the dropdown link,
  // so nothing stays open on the next page.
  useEffect(() => {
    setDdOpen(false);
    setMenuOpen(false);
    setAcctOpen(false);
    if (document.activeElement instanceof HTMLElement && document.activeElement.closest('.nav')) document.activeElement.blur();
  }, [pathname, search]);

  // Lock page scroll while the mobile menu is open, and start the sheet right
  // under the bar (the announcement strip may or may not be showing above it).
  useEffect(() => {
    if (!menuOpen) return undefined;
    const bar = document.querySelector('.nav');
    if (bar) document.documentElement.style.setProperty('--sheet-top', `${Math.max(0, bar.getBoundingClientRect().bottom)}px`);
    lenis?.stop();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { lenis?.start(); document.body.style.overflow = prev; };
  }, [menuOpen, lenis]);

  // Tracks "scrolled past the top" for the shadow. useCallback keeps the subscription stable.
  const onScroll = useCallback(({ scroll }) => {
    setScrolled(scroll > 8);
    // Never hide any more: the navbar stays visible all the time (sticky).
    setHidden(false);
  }, []);
  useLenisScroll(onScroll);

  // Slide the navbar back in whenever something is added, so the cart badge
  // bump is visible even while the visitor is scrolling down the products.
  useEffect(() => { if (cartCount) setHidden(false); }, [cartCount]);

  // Smooth-scroll to in-page anchors; falls back to normal jump without Lenis.
  // On any page other than home (e.g. /login), go to the home page first:
  // Home.jsx reads the #hash and scrolls to that section once it has loaded.
  const go = (e, href) => {
    // Page routes (/shop, /journal...) go through the router.
    if (href.startsWith('/')) {
      e.preventDefault();
      setMenuOpen(false);
      setDdOpen(false);
      navigate(href);
      return;
    }
    if (!href.startsWith('#')) return;
    e.preventDefault();
    setMenuOpen(false);
    if (pathname !== '/') {
      navigate(href === '#top' ? '/' : `/${href}`);
      return;
    }
    const target = href === '#top' ? 0 : document.querySelector(href);
    if (lenis) lenis.scrollTo(target ?? 0, { offset: -96 }) // -96: clear the sticky navbar (76px) + 20px;
    else if (target) target.scrollIntoView?.({ behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header
      className={`nav ${hidden && !menuOpen ? 'nav--hidden' : ''} ${scrolled ? 'nav--scrolled' : ''}`}
    >
      <div className="container nav__inner">
        {/* On the home page the logo smooth-scrolls to the top; elsewhere it routes home. */}
        <Logo onClick={(e) => pathname === '/' && go(e, '#top')} />

        {/* ---------- Desktop links ---------- */}
        <nav className="nav__links" aria-label="Main">
          {navLinks.map((link) =>
            link.hasMenu ? (
              // Dropdown opens on hover and keyboard focus, and closes as soon
              // as a link inside is clicked (state, not CSS :hover).
              <div
                className={`nav__item nav__item--menu${ddOpen ? ' is-open' : ''}`}
                key={link.label}
                onMouseEnter={() => setDdOpen(true)}
                onMouseLeave={() => setDdOpen(false)}
                onFocus={() => setDdOpen(true)}
                onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDdOpen(false); }}
                onKeyDown={(e) => { if (e.key === 'Escape') setDdOpen(false); }}
              >
                <a href={link.href} onClick={(e) => go(e, link.href)} aria-haspopup="true" aria-expanded={ddOpen}>
                  {link.label}
                  <svg viewBox="0 0 12 12" aria-hidden="true" className="nav__chev">
                    <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  </svg>
                </a>
                <div className="nav__dropdown" role="menu">
                  {CATEGORIES.map((c) => (
                    <a key={c.slug} href={`/shop?category=${c.slug}`} role="menuitem" onClick={(e) => go(e, `/shop?category=${c.slug}`)}>
                      {c.name}
                    </a>
                  ))}
                </div>
              </div>
            ) : (
              <a className="nav__item" key={link.label} href={link.href} onClick={(e) => go(e, link.href)}>
                {link.label}
              </a>
            )
          )}
        </nav>

        {/* ---------- Right-side actions ---------- */}
        <div className="nav__actions">
          {/* Search opens the shop page with the search box focused. */}
          <button className="nav__icon" type="button" aria-label="Search products" onClick={() => navigate('/shop?focus=search')}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
              <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          {/* Account: signed out -> person icon linking to /login.
              Signed in -> Google profile photo; click opens a small menu
              with the name, email and Sign out. */}
          {user ? (
            <div className="nav__acct" onMouseLeave={() => setAcctOpen(false)}>
              <button
                type="button"
                className="nav__icon nav__avatar"
                aria-label={`Account: ${user.name || user.email}`}
                aria-expanded={acctOpen}
                onClick={() => setAcctOpen((v) => !v)}
              >
                {user.picture ? (
                  <img src={user.picture} alt="" referrerPolicy="no-referrer" />
                ) : (
                  <span>{(user.name || user.email).charAt(0).toUpperCase()}</span>
                )}
              </button>
              <AnimatePresence>
                {acctOpen && (
                  <motion.div
                    className="nav__acct-menu"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.2 }}
                  >
                    <p className="nav__acct-name">{user.name}</p>
                    <p className="nav__acct-email">{user.email}</p>
                    <Link className="nav__acct-link" to="/account/orders" onClick={() => setAcctOpen(false)}>My orders</Link>
                    <Link className="nav__acct-link" to="/track-order" onClick={() => setAcctOpen(false)}>Track an order</Link>
                    <button type="button" className="nav__acct-out" onClick={() => { setAcctOpen(false); signOut(); }}>
                      Sign out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link className={`nav__icon${pathname === '/login' ? ' nav__icon--active' : ''}`} to="/login" aria-label="Sign in">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8.5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </Link>
          )}
          {/* Cart pill keeps the brand maroon from the current site. */}
          {/* Opens the slide-out cart (components/CartDrawer). */}
          {/* Cart: one round bag icon; the count sits in a small badge (hidden at 0). */}
          <button type="button" className="nav__cart" onClick={openCart} aria-label={`Open cart, ${cartCount} items`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
              <path d="M9 10V7a3 3 0 0 1 6 0v3" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            {/* key={cartCount} re-mounts the badge so the CSS "bump" plays on every add */}
            {cartCount > 0 && (
              <span key={cartCount} className="nav__cart-count nav__cart-count--bump" aria-hidden="true">{cartCount > 99 ? '99+' : cartCount}</span>
            )}
          </button>

          {/* Burger: only visible below 960px. */}
          <button
            className="nav__burger"
            type="button"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <span /><span />
          </button>
        </div>
      </div>

      {/* ---------- Mobile menu (animated in/out) ----------
          Rendered into <body> through a portal: the bar's backdrop-filter
          makes it the containing block for position:fixed children, which
          squeezed the old menu into the 76px bar ("navbar totally off"). */}
      {createPortal(<AnimatePresence>
        {menuOpen && (
          <motion.nav
            className="nav__sheet"
            aria-label="Mobile"
            data-lenis-prevent
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* Main links: one per row, with a divider, sized for thumbs. */}
            <ul className="nav__sheet-list">
              {navLinks.map((link, i) => (
                <motion.li
                  key={link.label}
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.1 + i * 0.05, duration: 0.4 }}
                >
                  <a href={link.href} onClick={(e) => go(e, link.href)}>
                    {link.label}
                    <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.4" /></svg>
                  </a>
                </motion.li>
              ))}
            </ul>

            {/* Categories as tappable chips (were plain text before). */}
            <p className="nav__sheet-heading">Shop by category</p>
            <div className="nav__sheet-cats">
              {CATEGORIES.map((c) => (
                <a key={c.slug} href={`/shop?category=${c.slug}`} onClick={(e) => go(e, `/shop?category=${c.slug}`)}>{c.name}</a>
              ))}
            </div>

            {/* Account + orders */}
            <div className="nav__sheet-foot">
              {user ? (
                <>
                  <p className="nav__sheet-user">Signed in as <b>{user.name || user.email}</b></p>
                  <Link className="nav__sheet-acct" to="/account/orders" onClick={() => setMenuOpen(false)}>My orders</Link>
                </>
              ) : (
                <Link className="nav__sheet-acct nav__sheet-acct--solid" to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
              )}
              <Link className="nav__sheet-acct" to="/track-order" onClick={() => setMenuOpen(false)}>Track an order</Link>
              {user && (
                <button type="button" className="nav__sheet-acct" onClick={() => { setMenuOpen(false); signOut(); }}>Sign out</button>
              )}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>, document.body)}
    </header>
  );
}
