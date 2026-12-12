// admin/AdminApp.jsx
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
import Login from './pages/Login.jsx';
import './admin.css';

// Each page is its own small chunk, loaded when first opened.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Orders = lazy(() => import('./pages/Orders.jsx'));
const OrderDetail = lazy(() => import('./pages/OrderDetail.jsx'));
const Products = lazy(() => import('./pages/Products.jsx'));
const ProductForm = lazy(() => import('./pages/ProductForm.jsx'));
const Categories = lazy(() => import('./pages/Categories.jsx'));
const Customers = lazy(() => import('./pages/Customers.jsx'));
const CustomerDetail = lazy(() => import('./pages/CustomerDetail.jsx'));
const Enquiries = lazy(() => import('./pages/Enquiries.jsx'));
const Reviews = lazy(() => import('./pages/Reviews.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Staff = lazy(() => import('./pages/Staff.jsx'));
const Roles = lazy(() => import('./pages/Roles.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Activity = lazy(() => import('./pages/Activity.jsx'));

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
            ['orders', 'orders.view', Orders],
            ['orders/:id', 'orders.view', OrderDetail],
            ['products', 'products.view', Products],
            ['products/new', 'products.create', ProductForm],
            ['products/:id', 'products.view', ProductForm],
            ['categories', 'categories.view', Categories],
            ['customers', 'customers.view', Customers],
            ['customers/:id', 'customers.view', CustomerDetail],
            ['enquiries', 'enquiries.view', Enquiries],
            ['reviews', 'reviews.view', Reviews],
            ['reports', 'reports.view', Reports],
            ['staff', 'staff.view', Staff],
            ['roles', 'roles.view', Roles],
            ['settings', 'settings.view', Settings],
            ['activity', 'activity.view', Activity],
          ].map(([path, perm, Page]) => (
            <Route key={path} path={path} element={<Need perm={perm}><Suspense fallback={<PageLoading />}><Page /></Suspense></Need>} />
          ))}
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
