import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { searchPlaces } from '@/lib/places';

const Q = z.object({ q: z.string().trim().min(2).max(80), lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** GET /api/places?q=mall&lat=..&lon=..  ->  places near the selected city, with a guessed type. */
export async function GET(req: Request) {
  const g = guard(req, 90);
  if (g) return g;
  try {
    const u = new URL(req.url).searchParams;
    const q = Q.parse({ q: u.get('q'), lat: u.get('lat'), lon: u.get('lon') });
    return ok(await searchPlaces(q.q, q.lat, q.lon), 3600);
  } catch (e) { return fail(e); }
}
