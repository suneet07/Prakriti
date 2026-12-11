// server/src/middleware/rateLimit.js
// -----------------------------------------------------------------------------
// Very small in-memory rate limiter for public forms (orders, quotes, contact,
// reviews, order tracking), so a script can't flood the database.
//   router.post('/', rateLimit({ windowMs: 10 * 60_000, max: 10 }), handler)
// Per IP address. Resets when the server restarts (fine for one server).
// -----------------------------------------------------------------------------
export function rateLimit({ windowMs = 10 * 60_000, max = 20 } = {}) {
  const hits = new Map(); // ip -> { count, reset }
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip;
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + windowMs });
    } else if (++entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.reset - now) / 1000));
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
    }
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k); // tidy up
    return next();
  };
}
