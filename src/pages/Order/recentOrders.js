// pages/Order/recentOrders.js
// Orders placed from this browser (number + secret link key), so a guest can
// find them again from the Track order page. Newest first, max 10.
const KEY = 'prk_recent_orders';

export function rememberOrder(number, key) {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]').filter((o) => o.number !== number);
    list.unshift({ number, key, at: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 10)));
  } catch { /* storage unavailable: ignore */ }
}

export function recentOrders() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}
