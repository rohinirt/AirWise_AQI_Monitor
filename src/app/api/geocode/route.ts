import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { searchCities } from '@/lib/openmeteo';

const Q = z.object({ q: z.string().trim().min(2).max(60) });

/** GET /api/geocode?q=hyder  ->  Indian cities and areas matching the text. */
export async function GET(req: Request) {
  const g = guard(req, 120);
  if (g) return g;
  try {
    const q = Q.parse({ q: new URL(req.url).searchParams.get('q') });
    return ok(await searchCities(q.q), 86400);
  } catch (e) { return fail(e); }
}
