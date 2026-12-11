// lib/api.js
// -----------------------------------------------------------------------------
// Tiny fetch helper for our Express API (Vite proxies /api to port 5000).
//   await api('/orders', { method: 'POST', body: { ... } })
// - sends/receives JSON, includes the session cookie
// - `body` may be a plain object (it is JSON-encoded for you)
// - throws an Error with the server's message (err.status = HTTP status,
//   err.details = per-field errors when the server sends them)
// -----------------------------------------------------------------------------
export async function api(path, { body, ...options } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...options,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Please check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Could not reach the server. Is it running?');
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}
