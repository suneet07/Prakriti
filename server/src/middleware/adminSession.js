// server/src/middleware/adminSession.js
// -----------------------------------------------------------------------------
// SESSION-BASED login for the admin panel (express-session + MongoDB store).
//
// Why sessions here (and not a JWT like the customer cookie)?
//   - The session lives on the SERVER (in MongoDB, collection "admin_sessions").
//     The browser only holds a random session id in an httpOnly cookie.
//   - So we can end a session instantly: sign out, block a staff member, or
//     change their role, and it takes effect on their very next request.
//
// Cookie: "prk_admin.sid"
//   httpOnly  page JavaScript can't read it (XSS can't steal it)
//   sameSite  'strict': never sent from other sites (CSRF protection)
//   secure    HTTPS only in production
//   maxAge    ADMIN_SESSION_HOURS (default 8 hours), renewed on activity (rolling)
//
// Extra CSRF guard: every admin request that changes data must carry the
// header "X-Requested-With: XMLHttpRequest". Our AJAX helper (src/admin/lib/
// adminApi.js) always sends it; a plain HTML form from another site can't.
// -----------------------------------------------------------------------------
import session from 'express-session';
import MongoStore from 'connect-mongo';
import { config } from '../config.js';
import { Staff } from '../models/Staff.js';
import { Role } from '../models/Role.js';

export const ADMIN_COOKIE = 'prk_admin.sid';

/** The express-session middleware, mounted only on /api/admin. */
export function adminSession() {
  return session({
    name: ADMIN_COOKIE,
    secret: config.sessionSecret,
    proxy: config.isProd,       // trust Render/reverse-proxy TLS so Secure cookies are set
    resave: false,              // don't re-save unchanged sessions
    saveUninitialized: false,   // no session (and no cookie) until someone signs in
    rolling: true,              // every request pushes the expiry forward
    store: MongoStore.create({
      mongoUrl: config.mongoUri,
      collectionName: 'admin_sessions',
      ttl: config.adminSessionHours * 60 * 60, // MongoDB deletes expired sessions itself
    }),
    cookie: {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.isProd,
      path: '/api/admin',
      maxAge: config.adminSessionHours * 60 * 60 * 1000,
    },
  });
}

/** Block cross-site form posts: data-changing calls must come from our AJAX helper. */
export function requireAjax(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
    return res.status(403).json({ error: 'Request blocked (missing AJAX header).' });
  }
  return next();
}

/**
 * Route guard: a staff member must be signed in (and still active).
 * Loads the account fresh from MongoDB on every request, so a role change or
 * a block applies immediately. Sets req.staff.
 */
export async function requireStaff(req, res, next) {
  const id = req.session?.staffId;
  if (!id) return res.status(401).json({ error: 'Please sign in to the admin panel.' });
  try {
    const staff = await Staff.findById(id);
    if (!staff || !staff.active) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Your admin access has been removed.' });
    }
    // AUDIT FIX: a password change / reset now signs out every OTHER session
    // of that account. Before, if a staff password leaked and the owner reset
    // it, whoever was already signed in stayed signed in for up to 8 hours
    // (or 7 days with "remember me"). authAt is set at sign-in.
    const changed = staff.passwordChangedAt?.getTime();
    if (changed && !(req.session.authAt >= changed)) {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Your password was changed. Please sign in again.' });
    }
    // The role decides the permissions (loaded fresh: edits apply at once).
    const role = await Role.findOne({ key: staff.role });
    req.staff = staff;
    req.role = role;
    req.permissions = new Set(role ? role.effectivePermissions() : []);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Permission guard (RBAC): use after requireStaff.
 *   router.post('/x', can('orders.write'), handler)
 * Answers 403 when the staff member's role lacks the permission.
 */
/**
 * AUDIT FIX (privilege escalation): may this staff member hand out these
 * permissions? Super Admin: always. Anyone else: only permissions they hold
 * themselves. Without this, someone with "Roles: manage" or "Staff: edit"
 * could give their own role (or a second account) every permission,
 * including credentials and staff, and make themselves an Admin.
 */
export const holdsAll = (req, perms) => req.role?.key === 'super_admin' || (perms || []).every((p) => req.permissions?.has(p));

export const can = (permission) => (req, res, next) => {
  if (req.permissions?.has(permission)) return next();
  return res.status(403).json({ error: 'Your role does not allow this action.', permission });
};
