// admin/AdminApp.jsx
// -----------------------------------------------------------------------------
// The admin panel (lives at /admin, loaded only when someone opens it).
// Sections follow the demo panel's menu (see components/nav.js):
//
//   Overview        dashboard, notifications
//   Orders & sales  orders (+ new / processing / shipped views), order detail
//                   (Razorpay + Shiprocket), RFQ quotations
//   Catalog         products (+ add, RFQ products, low stock), categories,
//                   attributes & variations
//   Customers       customers, enquiries
//   Marketing & SEO coupons, customer reviews, Google reviews, SEO engine,
//                   website health, SEO pages, SEO settings
//   Storefront      banners, branding & logos, menus, header & footer, social &
//                   contact, CMS pages, blog posts + categories, partners, team
//   Reports         sales reports, activity log
//   Settings        general, currency, GST, payment methods, shipping & couriers,
//                   credentials & SMTP, staff, roles (RBAC), recycle bin
//
// Every route is wrapped in <Need perm="..."> so a role without that
// permission sees a friendly "no access" screen (the server refuses anyway).
// All data moves by AJAX (lib/adminApi.js): no full page reloads.
// -----------------------------------------------------------------------------
// The admin panel (lives at /admin, loaded only when someone opens it).
//
//   /admin/login            sign in (session based, see server/src/middleware/adminSession.js)
//   /admin                  dashboard
//   /admin/orders[/:id]     orders, order detail (Razorpay + Shiprocket)
//   /admin/products[/new|/:id]  products, add / edit
//   /admin/categories       categories
//   /admin/customers[/:id]  customers
//   /admin/enquiries        corporate quotes + contact messages
//   /admin/reviews          product reviews
//   /admin/reports          sales reports
//   /admin/staff            staff accounts
//   /admin/roles            roles & permissions (RBAC)
//   /admin/settings         store, payments (Razorpay), shipping (Shiprocket)
//   /admin/activity         activity log
//
// Every route is wrapped in <Need perm="..."> so a role without that
// permission sees a friendly "no access" screen (the server refuses anyway).
// All data moves by AJAX (lib/adminApi.js): no full page reloads.
// -----------------------------------------------------------------------------
import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuth.jsx';
import { ConfirmProvider, ToastProvider, Empty } from './components/ui.jsx';
import Layout, { NAV } from './components/Layout.jsx';
import Login from './pages/auth/Login.jsx';
import './admin.css';

// Each page is its own small chunk, loaded when first opened.
const Dashboard = lazy(() => import('./pages/dashboard/Dashboard.jsx'));
const Orders = lazy(() => import('./pages/orders/Orders.jsx'));
const OrderDetail = lazy(() => import('./pages/orders/OrderDetail.jsx'));
const Products = lazy(() => import('./pages/catalog/Products.jsx'));
const ProductForm = lazy(() => import('./pages/catalog/ProductForm.jsx'));
const Categories = lazy(() => import('./pages/catalog/Categories.jsx'));
const Customers = lazy(() => import('./pages/customers/Customers.jsx'));
const CustomerDetail = lazy(() => import('./pages/customers/CustomerDetail.jsx'));
const Enquiries = lazy(() => import('./pages/marketing/Enquiries.jsx'));
const Reviews = lazy(() => import('./pages/marketing/Reviews.jsx'));
const Reports = lazy(() => import('./pages/system/Reports.jsx'));
const Staff = lazy(() => import('./pages/settings/Staff.jsx'));
const Roles = lazy(() => import('./pages/settings/Roles.jsx'));
const Activity = lazy(() => import('./pages/system/Activity.jsx'));
const Quotations = lazy(() => import('./pages/orders/Quotations.jsx'));
// Named exports from multi-section files (one chunk per file).
const named = (load, name) => lazy(() => load().then((m) => ({ default: m[name] })));
const sections = () => import('./pages/content/Sections.jsx');
const editors = () => import('./pages/content/Editors.jsx');
const settingsPages = () => import('./pages/settings/Settings.jsx');
const seoPages = () => import('./pages/marketing/Seo.jsx');
const systemPages = () => import('./pages/system/System.jsx');
const Coupons = named(sections, 'Coupons');
const Attributes = named(sections, 'Attributes');
const Banners = named(sections, 'Banners');
const Menus = named(sections, 'Menus');
const Partners = named(sections, 'Partners');
const Team = named(sections, 'Team');
const BlogCategories = named(sections, 'BlogCategories');
const BlogPosts = named(sections, 'BlogPosts');
const CmsPages = named(sections, 'CmsPages');
const BlogEditor = named(editors, 'BlogEditor');
const PageEditor = named(editors, 'PageEditor');
const GeneralSettings = named(settingsPages, 'GeneralSettings');
const CurrencySettings = named(settingsPages, 'CurrencySettings');
const TaxSettings = named(settingsPages, 'TaxSettings');
const PaymentSettings = named(settingsPages, 'PaymentSettings');
const ShippingSettings = named(settingsPages, 'ShippingSettings');
const CredentialSettings = named(settingsPages, 'CredentialSettings');
const BrandingSettings = named(settingsPages, 'BrandingSettings');
const HeaderFooterSettings = named(settingsPages, 'HeaderFooterSettings');
const ContactSettings = named(settingsPages, 'ContactSettings');
const SeoSettings = named(settingsPages, 'SeoSettings');
const GoogleReviewsSettings = named(settingsPages, 'GoogleReviewsSettings');
const SeoEngine = named(seoPages, 'SeoEngine');
const SeoHealth = named(seoPages, 'SeoHealth');
const SeoPages = named(seoPages, 'SeoPages');
const RecycleBin = named(systemPages, 'RecycleBin');
const Notifications = named(systemPages, 'Notifications');

/* Light / dark theme, remembered on this device. Follows the OS the first time. */
function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('prk_admin_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch { return 'light'; }
  });
  useEffect(() => {
    try { localStorage.setItem('prk_admin_theme', theme); } catch { /* ignore */ }
    // On <html> too, so modals and toasts (rendered at the end of <body>) match.
    document.documentElement.dataset.admTheme = theme;
    return () => { delete document.documentElement.dataset.admTheme; };
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

/* Permission gate for one page. */
function Need({ perm, children }) {
  const { can } = useAdminAuth();
  if (can(perm)) return children;
  return <Empty icon="lock" title="No access" text="Your role does not include this section. Ask a Super Admin if you need it." />;
}

/* First page this person may open (a Support role may not see the dashboard). */
function Home() {
  const { can } = useAdminAuth();
  if (can('dashboard.view')) return <Need perm="dashboard.view"><Dashboard /></Need>;
  const first = NAV.flatMap((g) => g.items).find((i) => can(i.perm));
  return first ? <Navigate to={first.to} replace /> : <Empty icon="lock" title="No sections yet" text="Your role has no permissions. Ask a Super Admin." />;
}

function Panel() {
  const { staff, checking } = useAdminAuth();
  const [theme, toggleTheme] = useTheme();
  const location = useLocation();

  useEffect(() => { document.title = 'Admin | Prakritik'; }, [location.pathname]);

  if (checking) return <div className="adm" data-theme={theme}><div className="adm-boot"><span className="a-spin" /></div></div>;

  return (
    <div className="adm" data-theme={theme}>
      <Routes>
        <Route path="login" element={staff ? <Navigate to={location.state?.from || '/admin'} replace /> : <Login theme={theme} toggleTheme={toggleTheme} />} />
        <Route element={staff ? <Layout theme={theme} toggleTheme={toggleTheme} /> : <Navigate to="/admin/login" replace state={{ from: location.pathname + location.search }} />}>
          <Route index element={<Suspense fallback={<PageLoading />}><Home /></Suspense>} />
          {[
            ['notifications', 'notifications.view', Notifications],
            ['orders', 'orders.view', Orders],
            ['orders/:id', 'orders.view', OrderDetail],
            ['quotations', 'quotations.view', Quotations],
            ['products', 'products.view', Products],
            ['products/new', 'products.create', ProductForm],
            ['products/:id', 'products.view', ProductForm],
            ['categories', 'categories.view', Categories],
            ['attributes', 'attributes.view', Attributes],
            ['customers', 'customers.view', Customers],
            ['customers/:id', 'customers.view', CustomerDetail],
            ['enquiries', 'enquiries.view', Enquiries],
            ['coupons', 'coupons.view', Coupons],
            ['reviews', 'reviews.view', Reviews],
            ['google-reviews', 'google_reviews.view', GoogleReviewsSettings],
            ['seo', 'seo.view', SeoEngine],
            ['seo/health', 'seo.view', SeoHealth],
            ['seo/pages', 'seo.view', SeoPages],
            ['seo/settings', 'seo.view', SeoSettings],
            ['banners', 'content.view', Banners],
            ['branding', 'content.view', BrandingSettings],
            ['menus', 'content.view', Menus],
            ['header-footer', 'content.view', HeaderFooterSettings],
            ['social-contact', 'settings.view', ContactSettings],
            ['pages', 'content.view', CmsPages],
            ['pages/:id', 'content.view', PageEditor],
            ['blog', 'blog.view', BlogPosts],
            ['blog/:id', 'blog.view', BlogEditor],
            ['blog-categories', 'blog.view', BlogCategories],
            ['partners', 'content.view', Partners],
            ['team', 'content.view', Team],
            ['reports', 'reports.view', Reports],
            ['activity', 'activity.view', Activity],
            ['settings/general', 'settings.view', GeneralSettings],
            ['settings/currency', 'settings.view', CurrencySettings],
            ['settings/tax', 'settings.view', TaxSettings],
            ['settings/payments', 'settings.view', PaymentSettings],
            ['settings/shipping', 'settings.view', ShippingSettings],
            ['settings/credentials', 'credentials.view', CredentialSettings],
            ['staff', 'staff.view', Staff],
            ['roles', 'roles.view', Roles],
            ['trash', 'trash.view', RecycleBin],
          ].map(([path, perm, Page]) => (
            <Route key={path} path={path} element={<Need perm={perm}><Suspense fallback={<PageLoading />}><Page /></Suspense></Need>} />
          ))}
          {/* Old v1 address of settings: send to the new General page. */}
          <Route path="settings" element={<Navigate to="/admin/settings/general" replace />} />
          <Route path="*" element={<Empty icon="search" title="Page not found" text="This admin page does not exist." />} />
        </Route>
      </Routes>
    </div>
  );
}

const PageLoading = () => <div className="a-pageloading"><span className="a-spin" /></div>;

export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Panel />
        </ConfirmProvider>
      </ToastProvider>
    </AdminAuthProvider>
  );
}
