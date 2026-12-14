// components/CartDrawer/CartDrawer.jsx
// -----------------------------------------------------------------------------
// Slide-out cart, opened from the navbar's "My Cart" (and after "Add to cart"
// on the product page).
//  - each line: photo, name, personalisation, quantity stepper, remove
//  - progress bar towards free delivery (₹999)
//  - subtotal, delivery, total (GST included) and "Checkout"
// Smooth scrolling (Lenis) is paused while it's open, and Esc closes it.
// -----------------------------------------------------------------------------
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useCart } from '../../context/CartContext.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSite } from '../../context/SiteContext.jsx';
import { useLenis } from '../../hooks/useLenis.jsx';
import { rupees } from '../../lib/pricing.js';
import './CartDrawer.css';
import { focus } from '../../lib/focus.js'; // keep photo subjects in view when cropped

const EASE = [0.22, 1, 0.36, 1];

export default function CartDrawer() {
  const { lines, count, totals, drawerOpen, closeCart, setQty, removeItem } = useCart();
  const { user } = useAuth();
  const { rules } = useSite();
  const lenis = useLenis();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Pause page scrolling while open; Esc closes.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && closeCart();
    window.addEventListener('keydown', onKey);
    return () => {
      lenis?.start();
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen, lenis]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close when the page changes (e.g. clicking a product name inside).
  useEffect(() => { closeCart(); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const freeAbove = rules.freeAbove || 0;
  const toFree = Math.max(0, freeAbove - totals.subtotal);
  const freePct = freeAbove > 0 ? Math.min(100, (totals.subtotal / freeAbove) * 100) : 100;

  return (
    <AnimatePresence>
      {drawerOpen && (
        <>
          <motion.div
            className="cdrawer__scrim"
            onClick={closeCart}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.aside
            className="cdrawer"
            role="dialog"
            aria-modal="true"
            aria-label="Your cart"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.55, ease: EASE }}
          >
            <header className="cdrawer__head">
              <h2>Your cart <span>{count}</span></h2>
              <button type="button" className="cdrawer__close" onClick={closeCart} aria-label="Close cart">×</button>
            </header>

            {lines.length === 0 ? (
              <div className="cdrawer__empty">
                <p>Your cart is empty.</p>
                <Link className="sbtn sbtn--solid" to="/shop" onClick={closeCart}>Browse the shop</Link>
              </div>
            ) : (
              <>
                {/* Free delivery progress */}
                <div className="cdrawer__free">
                  <p>
                    {toFree > 0 ? (
                      <>Add <b>{rupees(toFree)}</b> more for free delivery.</>
                    ) : (
                      <>You’ve unlocked <b>free delivery</b>.</>
                    )}
                  </p>
                  <span className="cdrawer__bar"><motion.i animate={{ width: `${freePct}%` }} transition={{ duration: 0.6, ease: EASE }} /></span>
                </div>

                {/* data-lenis-prevent: let this list scroll natively */}
                <ul className="cdrawer__lines" data-lenis-prevent>
                  <AnimatePresence initial={false}>
                    {lines.map((l) => (
                      <motion.li
                        key={l.key}
                        className="cline"
                        layout
                        initial={{ opacity: 0, x: 30 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 60, height: 0, marginBottom: 0, paddingBottom: 0 }}
                        transition={{ duration: 0.4, ease: EASE }}
                      >
                        <Link to={`/product/${l.slug}`} className="cline__img"><img src={l.product.img} alt="" style={focus(l.product.img)} /></Link>
                        <div className="cline__info">
                          <Link to={`/product/${l.slug}`} className="cline__name">{l.product.name}</Link>
                          {l.personalization && (
                            <p className="cline__pers">
                              {l.personalization.names && <>Names: {l.personalization.names}<br /></>}
                              {l.personalization.message && <>Message: “{l.personalization.message}”</>}
                            </p>
                          )}
                          <div className="cline__row">
                            <div className="stepper stepper--sm" aria-label="Quantity">
                              <button type="button" onClick={() => setQty(l.key, l.qty - 1)} aria-label="One less">−</button>
                              <output>{l.qty}</output>
                              <button type="button" onClick={() => setQty(l.key, l.qty + 1)} aria-label="One more">+</button>
                            </div>
                            <b>{rupees(l.lineTotal)}</b>
                          </div>
                          <button type="button" className="cline__remove" onClick={() => removeItem(l.key)}>Remove</button>
                        </div>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>

                <footer className="cdrawer__foot">
                  <dl className="sumlist">
                    <div><dt>Subtotal</dt><dd>{rupees(totals.subtotal)}</dd></div>
                    <div><dt>Delivery</dt><dd>{totals.shipping ? rupees(totals.shipping) : 'Free'}</dd></div>
                    {totals.taxMode === 'exclusive' && totals.gst > 0 && <div><dt>GST</dt><dd>{rupees(totals.gst)}</dd></div>}
                    <div className="sumlist__total"><dt>Total</dt><dd>{rupees(totals.total)}</dd></div>
                  </dl>
                  {totals.taxMode === 'inclusive' && totals.gst > 0 && <p className="cdrawer__tax">Includes {rupees(totals.gst)} GST.</p>}
                  {!user && <p className="cdrawer__tax">Sign in required to place an order.</p>}
                  <button
                    type="button"
                    className="sbtn sbtn--solid sbtn--block"
                    onClick={() => { closeCart(); navigate(user ? '/checkout' : '/login?next=/checkout'); }}
                  >
                    {user ? 'Checkout' : 'Sign in to order'}
                  </button>
                  <button type="button" className="cdrawer__keep" onClick={closeCart}>Keep shopping</button>
                </footer>
              </>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
