// admin/components/nav.js
// -----------------------------------------------------------------------------
// The admin menu as data (used by the sidebar, quick search, the page
// header's small section label and the "first page you may open" redirect).
// -----------------------------------------------------------------------------
/* Sidebar sections, grouped like the demo panel. `perm` = permission needed.
   Items with a query string (?status=placed) are filtered views of a list. */
export const NAV = [
  { group: 'Overview', items: [
    { to: '/admin', label: 'Dashboard', icon: 'dashboard', perm: 'dashboard.view', end: true },
    { to: '/admin/notifications', label: 'Notifications', icon: 'bell', perm: 'notifications.view', badge: 'notif' },
  ] },
  { group: 'Orders & sales', items: [
    { to: '/admin/orders', label: 'All orders', icon: 'orders', perm: 'orders.view' },
    { to: '/admin/orders?status=placed', label: 'New orders', icon: 'sparkle', perm: 'orders.view', badge: 'orders' },
    { to: '/admin/orders?status=confirmed', label: 'Processing', icon: 'box', perm: 'orders.view' },
    { to: '/admin/orders?status=shipped', label: 'Shipped', icon: 'truck', perm: 'orders.view' },
    { to: '/admin/quotations', label: 'RFQ quotations', icon: 'quote', perm: 'quotations.view', badge: 'rfq' },
  ] },
  { group: 'Catalog & inventory', items: [
    { to: '/admin/products', label: 'Products', icon: 'products', perm: 'products.view' },
    { to: '/admin/products/new', label: 'Add product', icon: 'plus', perm: 'products.create', end: true },
    { to: '/admin/categories', label: 'Categories', icon: 'categories', perm: 'categories.view' },
    { to: '/admin/attributes', label: 'Attributes & variations', icon: 'layers', perm: 'attributes.view' },
    { to: '/admin/products?type=quotation', label: 'RFQ products', icon: 'quote', perm: 'products.view' },
    { to: '/admin/products?stock=low', label: 'Low stock', icon: 'alert', perm: 'products.view', badge: 'low' },
  ] },
  { group: 'Customers', items: [
    { to: '/admin/customers', label: 'Customers', icon: 'customers', perm: 'customers.view' },
    { to: '/admin/enquiries', label: 'Enquiries', icon: 'enquiries', perm: 'enquiries.view', badge: 'inbox' },
  ] },
  { group: 'Marketing & SEO', items: [
    { to: '/admin/coupons', label: 'Coupons', icon: 'tag', perm: 'coupons.view' },
    { to: '/admin/reviews', label: 'Customer reviews', icon: 'reviews', perm: 'reviews.view' },
    { to: '/admin/google-reviews', label: 'Google reviews', icon: 'google', perm: 'google_reviews.view' },
    { to: '/admin/seo', label: 'SEO engine', icon: 'globe', perm: 'seo.view', end: true },
    { to: '/admin/seo/health', label: 'Website health', icon: 'pulse', perm: 'seo.view' },
    { to: '/admin/seo/pages', label: 'SEO pages', icon: 'file', perm: 'seo.view' },
    { to: '/admin/seo/settings', label: 'SEO settings', icon: 'settings', perm: 'seo.view' },
  ] },
  { group: 'Storefront & content', items: [
    { to: '/admin/banners', label: 'Banners', icon: 'banner', perm: 'content.view' },
    { to: '/admin/branding', label: 'Branding & logos', icon: 'palette', perm: 'content.view' },
    { to: '/admin/menus', label: 'Menus', icon: 'nav', perm: 'content.view' },
    { to: '/admin/header-footer', label: 'Header & footer', icon: 'layers', perm: 'content.view' },
    { to: '/admin/social-contact', label: 'Social & contact', icon: 'phone', perm: 'settings.view' },
    { to: '/admin/pages', label: 'CMS pages', icon: 'file', perm: 'content.view' },
    { to: '/admin/blog', label: 'Blog posts', icon: 'pen', perm: 'blog.view' },
    { to: '/admin/blog-categories', label: 'Blog categories', icon: 'tag', perm: 'blog.view' },
    { to: '/admin/partners', label: 'Partners', icon: 'handshake', perm: 'content.view' },
    { to: '/admin/team', label: 'Team', icon: 'users', perm: 'content.view' },
  ] },
  { group: 'Reports', items: [
    { to: '/admin/reports', label: 'Sales reports', icon: 'reports', perm: 'reports.view' },
    { to: '/admin/activity', label: 'Activity log', icon: 'activity', perm: 'activity.view' },
  ] },
  { group: 'Settings & access', items: [
    { to: '/admin/settings/general', label: 'General', icon: 'settings', perm: 'settings.view' },
    { to: '/admin/settings/currency', label: 'Currency', icon: 'coins', perm: 'settings.view' },
    { to: '/admin/settings/tax', label: 'GST & taxes', icon: 'rupee', perm: 'settings.view' },
    { to: '/admin/settings/payments', label: 'Payment methods', icon: 'card', perm: 'settings.view' },
    { to: '/admin/settings/shipping', label: 'Shipping & couriers', icon: 'truck', perm: 'settings.view' },
    { to: '/admin/settings/credentials', label: 'Credentials & SMTP', icon: 'key', perm: 'credentials.view' },
    { to: '/admin/staff', label: 'Staff', icon: 'staff', perm: 'staff.view' },
    { to: '/admin/roles', label: 'Roles & permissions', icon: 'roles', perm: 'roles.view' },
    { to: '/admin/trash', label: 'Recycle bin', icon: 'restore', perm: 'trash.view' },
  ] },
];

/* Is this sidebar item the page we are on? Query-string items must match
   their query exactly; plain items lose to a more specific query item. */
export function navActive(item, { pathname, search }) {
  const [path, query] = item.to.split('?');
  if (query) return pathname === path && new URLSearchParams(search).toString() === new URLSearchParams(query).toString();
  if (item.end) return pathname === path;
  if (!(pathname === path || pathname.startsWith(`${path}/`))) return false;
  // "All orders" is not active on /admin/orders?status=placed, "Products" not on ?stock=low ...
  const sp = new URLSearchParams(search);
  if (NAV.some((g) => g.items.some((i) => i.to.startsWith(`${path}?`) && [...new URLSearchParams(i.to.split('?')[1]).keys()].every((k) => sp.has(k))))) return false;
  if (path === '/admin/products' && pathname === '/admin/products/new') return false;
  return true;
}

/* Group + label of the current page (for the page header's small label). */
export function navFind(loc) {
  for (const g of NAV) for (const i of g.items) if (navActive(i, loc)) return { group: g.group, item: i };
  for (const g of NAV) for (const i of g.items) if (loc.pathname.startsWith(i.to.split('?')[0]) && i.to !== '/admin') return { group: g.group, item: i };
  return null;
}

