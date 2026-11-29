/** Tiny in-memory fixed-window limiter. Good enough to blunt abuse on a free tier; use a shared store for real scale. */
const hits = new Map<string, { n: number; reset: number }>();

export function allow(key: string, max = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now > h.reset) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    return true;
  }
  h.n += 1;
  return h.n <= max;
}
