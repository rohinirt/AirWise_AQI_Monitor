import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { getAir } from '@/lib/openmeteo';

const Q = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** GET /api/air?lat=17.38&lon=78.48  ->  live air quality + weather for that point (cached 15 min). */
export async function GET(req: Request) {
  const g = guard(req);
  if (g) return g;
  try {
    const u = new URL(req.url).searchParams;
    const q = Q.parse({ lat: u.get('lat'), lon: u.get('lon') });
    return ok(await getAir(Number(q.lat.toFixed(3)), Number(q.lon.toFixed(3))));
  } catch (e) { return fail(e); }
}
