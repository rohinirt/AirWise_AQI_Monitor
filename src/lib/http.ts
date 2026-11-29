export class UpstreamError extends Error {
  constructor(message: string, public status = 502) { super(message); }
}

interface FetchOpts { headers?: Record<string, string>; revalidate?: number; timeoutMs?: number }

/** fetch + timeout + JSON parsing. Responses are cached by the Next.js data cache for `revalidate` seconds. */
export async function fetchJson(url: string, opts: FetchOpts = {}): Promise<unknown> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 8000);
  try {
    const res = await fetch(url, { headers: opts.headers, signal: ctl.signal, next: { revalidate: opts.revalidate ?? 900 } });
    if (!res.ok) throw new UpstreamError(`Upstream service returned ${res.status}`);
    return await res.json();
  } catch (e) {
    if (e instanceof UpstreamError) throw e;
    throw new UpstreamError('Upstream service did not respond');
  } finally {
    clearTimeout(timer);
  }
}
