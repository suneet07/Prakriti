// context/AuthContext.jsx
// -----------------------------------------------------------------------------
// Who is signed in, shared with the whole app.
//
//   const { user, ready, signInWithGoogleCode, signOut } = useAuth();
//
//   user   -> { id, email, name, picture, role } or null
//   ready  -> false until the first "am I signed in?" check has finished
//
// The session itself is an httpOnly cookie set by the server, so this file
// never sees or stores a token. It only asks the API who the user is.
// -----------------------------------------------------------------------------
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// Shared fetch helper (JSON, cookie included, readable errors).
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  // On page load: restore the session if the cookie is still valid.
  useEffect(() => {
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null)) // 401 = signed out; server down = signed out
      .finally(() => setReady(true));
  }, []);

  // Google popup gave us a one-time code; the server turns it into a session.
  const signInWithGoogleCode = useCallback(async (code) => {
    const d = await api('/auth/google', { method: 'POST', body: { code } });
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async ({ name, email, phone, password }) => {
    const d = await api('/auth/register', { method: 'POST', body: { name, email, phone, password } });
    setUser(d.user);
    return d.user;
  }, []);

  const signInWithPassword = useCallback(async ({ identifier, password }) => {
    const d = await api('/auth/login', { method: 'POST', body: { identifier, password } });
    setUser(d.user);
    return d.user;
  }, []);

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      ready,
      signInWithGoogleCode,
      register,
      signInWithPassword,
      signOut,
    }),
    [user, ready, signInWithGoogleCode, register, signInWithPassword, signOut]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
