// server/src/lib/rbac.js
// -----------------------------------------------------------------------------
// RBAC (role-based access control) for the admin panel.
//
// How it works:
//   1. Permissions are "module.action" strings, e.g. 'orders.update_status'.
//      The full list is PERMISSION_GROUPS below (the Roles page shows them
//      grouped by module with a checkbox each).
//   2. A ROLE is a named list of permissions, stored in MongoDB (models/Role.js).
//      The SYSTEM roles below are created on first start; admins can edit
//      their permissions or add their own custom roles from the panel.
//      'super_admin' is special: it always has every permission and can't be
//      edited or deleted (so nobody can lock the owner out).
//   3. Every staff account has one role. Every admin API route declares the
//      permission it needs:   router.patch('/:id', can('orders.update'), handler)
//
// The React panel receives the same permission list from /api/admin/auth/me
// and hides buttons the person can't use. The SERVER check is the real guard.
// -----------------------------------------------------------------------------

/* module -> { label, actions: { action: description } } */
export const PERMISSION_GROUPS = {
  dashboard: { label: 'Dashboard', actions: { view: 'See the dashboard (sales, counts, charts)' } },
  orders: {
    label: 'Orders',
    actions: {
      view: 'See the order list and order details',
      update: 'Edit internal notes and the delivery address',
      update_status: 'Move orders through the pipeline (confirm, ship, deliver, cancel)',
      export: 'Download orders as CSV',
    },
  },
  payments: {
    label: 'Payments (Razorpay)',
    actions: {
      view: 'See payment details from Razorpay',
      refund: 'Refund a Razorpay payment (full or partial)',
      mark_paid: 'Mark a COD order as paid (cash received)',
    },
  },
  shipping: {
    label: 'Shipping (Shiprocket)',
    actions: {
      view: 'See shipment and tracking details',
      manage: 'Create shipments, assign AWB, schedule pickup, print labels, cancel',
    },
  },
  products: {
    label: 'Products',
    actions: { view: 'See products', create: 'Add products', update: 'Edit products, prices, stock', delete: 'Move products to the recycle bin / restore' },
  },
  categories: {
    label: 'Categories',
    actions: { view: 'See categories', create: 'Add categories', update: 'Edit categories', delete: 'Delete empty categories' },
  },
  customers: { label: 'Customers', actions: { view: 'See customer accounts and their orders' } },
  enquiries: {
    label: 'Enquiries',
    actions: { view: 'See contact messages and corporate quote requests', update: 'Change status, mark handled', delete: 'Delete enquiries' },
  },
  reviews: { label: 'Reviews', actions: { view: 'See product reviews', moderate: 'Hide / show reviews', delete: 'Delete reviews' } },
  reports: { label: 'Reports', actions: { view: 'See sales reports', export: 'Download reports as CSV' } },
  staff: { label: 'Staff', actions: { view: 'See staff accounts', create: 'Add staff', update: 'Edit staff, change roles, block', delete: 'Delete staff accounts' } },
  roles: { label: 'Roles & Permissions', actions: { view: 'See roles', manage: 'Create, edit and delete roles' } },
  settings: { label: 'Settings', actions: { view: 'See store, payment and shipping settings', update: 'Change settings, test connections' } },
  activity: { label: 'Activity Log', actions: { view: 'See who changed what' } },
};

/* Flat list of every permission string, e.g. ['dashboard.view', 'orders.view', ...]. */
export const ALL_PERMISSIONS = Object.entries(PERMISSION_GROUPS).flatMap(([mod, g]) =>
  Object.keys(g.actions).map((a) => `${mod}.${a}`)
);

/** Keep only permission strings we know (drops typos / old ones). */
export const cleanPermissions = (list) => [...new Set((Array.isArray(list) ? list : []).filter((p) => ALL_PERMISSIONS.includes(p)))];

/* All permissions of one module, e.g. mod('orders') -> ['orders.view', ...]. */
const mod = (m) => Object.keys(PERMISSION_GROUPS[m].actions).map((a) => `${m}.${a}`);

/* The built-in roles, created on first start (see seedRoles in lib/seed.js). */
export const SYSTEM_ROLES = [
  {
    key: 'super_admin',
    name: 'Super Admin',
    description: 'Store owner. Always has every permission; cannot be edited or deleted.',
    permissions: ALL_PERMISSIONS,
  },
  {
    key: 'admin',
    name: 'Admin',
    description: 'Runs the store day to day. Everything except staff and roles.',
    permissions: ALL_PERMISSIONS.filter((p) => !p.startsWith('staff.') && !p.startsWith('roles.')),
  },
  {
    key: 'order_manager',
    name: 'Order Manager',
    description: 'Confirms, packs and ships orders through Shiprocket.',
    permissions: ['dashboard.view', ...mod('orders'), 'payments.view', 'payments.mark_paid', ...mod('shipping'), 'customers.view', 'products.view'],
  },
  {
    key: 'catalog_manager',
    name: 'Catalogue Manager',
    description: 'Adds and edits products, categories, stock and reviews.',
    permissions: ['dashboard.view', ...mod('products'), ...mod('categories'), ...mod('reviews')],
  },
  {
    key: 'support',
    name: 'Support',
    description: 'Answers customers: enquiries, orders (read), reviews.',
    permissions: ['dashboard.view', 'orders.view', 'shipping.view', 'customers.view', ...mod('enquiries'), 'reviews.view', 'reviews.moderate'],
  },
  {
    key: 'viewer',
    name: 'Viewer',
    description: 'Read-only access for an accountant or reviewer (no staff, roles or settings).',
    permissions: ALL_PERMISSIONS.filter((p) => p.endsWith('.view') && !/^(staff|roles|settings|activity)\./.test(p)),
  },
];

export const SUPER_ADMIN = 'super_admin';
