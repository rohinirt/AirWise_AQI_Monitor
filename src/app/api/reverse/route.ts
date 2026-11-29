import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { reverseGeocode } from '@/lib/places';

const Q = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** GET /api/reverse?lat=..&lon=..  ->  a readable place name for GPS coordinates. */
export async function GET(req: Request) {
  const g = guard(req, 30);
  if (g) return g;
  try {
    const u = new URL(req.url).searchParams;
    const q = Q.parse({ lat: u.get('lat'), lon: u.get('lon') });
    return ok(await reverseGeocode(Number(q.lat.toFixed(4)), Number(q.lon.toFixed(4))), 86400);
  } catch (e) { return fail(e); }
}
