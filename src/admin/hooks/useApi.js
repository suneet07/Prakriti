// admin/hooks/useApi.js
// -----------------------------------------------------------------------------
// Load data from an admin endpoint with loading + error state (AJAX).
//
//   const { data, loading, error, reload, setData } = useApi(`/orders?${qs}`);
//
// - Re-fetches whenever `path` changes (filters, page number...).
// - Cancels the old request if a newer one starts (no flicker of stale data).
// - Keeps the previous data on screen while the next page loads.
// - path = null skips loading (e.g. "new product" form).
// -----------------------------------------------------------------------------
import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi } from '../lib/adminApi.js';

export function useApi(path) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  const ctrl = useRef(null);

  useEffect(() => {
    if (!path) { setLoading(false); return undefined; }
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setLoading(true);
    setError('');
    adminApi(path, { signal: c.signal })
      .then((d) => { setData(d); setLoading(false); })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setLoading(false); } });
    return () => c.abort();
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload, setData };
}

/** Debounce a fast-changing value (search boxes): updates after `ms` of quiet. */
export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
