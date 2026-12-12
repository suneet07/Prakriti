// admin/lib/adminApi.js
// -----------------------------------------------------------------------------
// The ONE helper every admin screen uses to talk to the server (AJAX: the page
// never reloads; data comes back as JSON and React re-renders).
//
//   const data = await adminApi('/orders?status=placed');
//   await adminApi(`/orders/${id}/status`, { method: 'PATCH', body: { status: 'shipped' } });
//
// - Always sends the session cookie (credentials: 'include').
// - Always sends "X-Requested-With: XMLHttpRequest". The server refuses any
//   data-changing admin call without it, which blocks cross-site form posts.
// - On 401 (session ended) it fires a "prk-admin-logout" event; AdminAuth
//   listens and shows the login screen.
// - Throws an Error with the server's message (err.status, err.details).
// -----------------------------------------------------------------------------
export async function adminApi(path, { body, method = 'GET', signal } = {}) {
  const isForm = body instanceof FormData; // file uploads
  let res;
  try {
    res = await fetch(`/api/admin${path}`, {
      method,
      signal,
      credentials: 'include',
      headers: {
        'X-Requested-With': 'XMLHttpRequest',
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Could not reach the server. Is it running?');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    window.dispatchEvent(new Event('prk-admin-logout'));
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

/** Download a CSV from an admin endpoint (keeps the session cookie). */
export async function downloadCsv(path, filename) {
  const res = await fetch(`/api/admin${path}`, { credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  if (!res.ok) throw new Error('Download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
