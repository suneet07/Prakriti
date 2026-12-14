// App.jsx
// -----------------------------------------------------------------------------
// Top-level layout + routing (react-router).
//
//   /                      Home
//   /shop                  all products (search, filters, sort)
//   /product/:slug         one product
//   /checkout              contact, address, payment
//   /order/:number?k=      order confirmation / details (secret link)
//   /track-order           look up an order by number + email/phone
//   /account/orders        signed-in customer's orders
//   /about                 About Prakritik (own page since 2026-12-14)
//   /corporate-orders      corporate & bulk quote form
//   /contact  /faqs        help
//   /shipping-policy  /returns-refunds  /privacy-policy  /terms
//   /journal  /journal/:slug   Gifting Journal
//   /login                 sign in
//   /admin/*               ADMIN PANEL (separate layout, loaded only when
//                          visited, see src/admin/AdminApp.jsx)
//   anything else          404 page
//
// Announcement bar, Navbar, cart drawer, welcome toast and the WhatsApp button
// sit outside <Routes> so they stay mounted between pages.
// -----------------------------------------------------------------------------
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { SmoothScrollProvider, useLenis } from './hooks/useLenis.jsx';
import { CartProvider } from './context/CartContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { CatalogProvider } from './context/CatalogContext.jsx';
import { SiteProvider } from './context/SiteContext.jsx';
import { useSeo } from './hooks/useSeo.js';
import Announcement from './components/Announcement/Announcement.jsx';
import Navbar from './components/Navbar/Navbar.jsx';
import CartDrawer from './components/CartDrawer/CartDrawer.jsx';
import WhatsAppButton from './components/WhatsAppButton/WhatsAppButton.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login/Login.jsx';
import Register from './pages/Register/Register.jsx';
import Shop from './pages/Shop/Shop.jsx';
import Product from './pages/Product/Product.jsx';
import Checkout from './pages/Checkout/Checkout.jsx';
import Order from './pages/Order/Order.jsx';
import Track from './pages/Track/Track.jsx';
import MyOrders from './pages/Account/MyOrders.jsx';
import AboutPage from './pages/About/AboutPage.jsx';
import CorporateOrders from './pages/Corporate/CorporateOrders.jsx';
import Contact from './pages/Info/Contact.jsx';
import Faqs from './pages/Info/Faqs.jsx';
import Policy from './pages/Info/Policy.jsx';
import CmsPage from './pages/Info/CmsPage.jsx';
import NotFound from './pages/Info/NotFound.jsx';
import { JournalList, JournalPost } from './pages/Journal/Journal.jsx';

// The admin panel is a separate bundle: shoppers never download its code.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

/* Jump to the top whenever the page (pathname) changes, unless the URL has a
   #hash (Home handles those itself). Uses Lenis when it's running. */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const lenis = useLenis();
  useSeo({ path: pathname });
  useEffect(() => {
    if (hash) return;
    if (lenis) lenis.scrollTo(0, { immediate: true });
    else window.scrollTo(0, 0);
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Admin panel: own layout, no store navbar / cart / smooth scroll. */}
        <Route path="/admin/*" element={<Suspense fallback={<div className="admin-boot" />}><AdminApp /></Suspense>} />
        {/* Everything else is the storefront. */}
        <Route path="*" element={<Store />} />
      </Routes>
    </BrowserRouter>
  );
}

/* The storefront: providers, store chrome and the shop pages. */
function Store() {
  return (
    <>
      {/* SmoothScrollProvider starts Lenis once for the whole app and shares the
          instance (for scrollTo + scroll velocity) with any component that needs it. */}
      <SmoothScrollProvider>
        {/* AuthProvider: who is signed in (Google sign-in, session cookie). */}
        {/* CartProvider: shared cart (saved in localStorage) + the drawer state. */}
        <SiteProvider>
        <AuthProvider>
        {/* CatalogProvider: live products + categories (managed in /admin). */}
        <CatalogProvider>
        <CartProvider>
        <ScrollToTop />
        <Announcement />
        <Navbar />
        <CartDrawer />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/signup" element={<Register />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:slug" element={<Product />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order/:number" element={<Order />} />
          <Route path="/track-order" element={<Track />} />
          <Route path="/account/orders" element={<MyOrders />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/corporate-orders" element={<CorporateOrders />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faqs" element={<Faqs />} />
          <Route path="/shipping-policy" element={<Policy page="shipping-policy" />} />
          <Route path="/returns-refunds" element={<Policy page="returns-refunds" />} />
          <Route path="/privacy-policy" element={<Policy page="privacy-policy" />} />
          <Route path="/terms" element={<Policy page="terms" />} />
          <Route path="/pages/:slug" element={<CmsPage />} />
          <Route path="/journal" element={<JournalList />} />
          <Route path="/journal/:slug" element={<JournalPost />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <WhatsAppButton />
        </CartProvider>
        </CatalogProvider>
        </AuthProvider>
        </SiteProvider>
      </SmoothScrollProvider>
    </>
  );
}
