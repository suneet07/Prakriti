// admin/context/AdminAuth.jsx
// -----------------------------------------------------------------------------
// Who is signed in to the admin panel, and what they may do (RBAC).
//
//   const { staff, can, login, logout } = useAdminAuth();
//   {can('orders.update_status') && <button>Ship</button>}
//
// On load it asks GET /api/admin/auth/me. The server keeps the session (in
// MongoDB); the browser only has an httpOnly session-id cookie, so there is
// nothing secret in JavaScript. The permission list here only hides buttons;
// the server checks every request again.
// -----------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { adminApi } from '../lib/adminApi.js';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [staff, setStaff] = useState(null);
  const [checking, setChecking] = useState(true); // first /me call still running

  const refresh = useCallback(async () => {
    try {
      const d = await adminApi('/auth/me');
      setStaff(d.staff);
    } catch {
      setStaff(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Any 401 from any screen (session expired / blocked) signs the panel out.
  useEffect(() => {
    const onLogout = () => setStaff(null);
    window.addEventListener('prk-admin-logout', onLogout);
    return () => window.removeEventListener('prk-admin-logout', onLogout);
  }, []);

  const login = useCallback(async (email, password, remember) => {
    const d = await adminApi('/auth/login', { method: 'POST', body: { email, password, remember } });
    setStaff(d.staff);
    return d.staff;
  }, []);

  const logout = useCallback(async () => {
    await adminApi('/auth/logout', { method: 'POST' }).catch(() => {});
    setStaff(null);
  }, []);

  const value = useMemo(() => {
    const perms = new Set(staff?.permissions ?? []);
    return {
      staff,
      checking,
      login,
      logout,
      refresh,
      /** can('orders.view') or can(['a', 'b']) = has ANY of them */
      can: (p) => (Array.isArray(p) ? p.some((x) => perms.has(x)) : perms.has(p)),
    };
  }, [staff, checking, login, logout, refresh]);

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export const useAdminAuth = () => useContext(AdminAuthContext);
