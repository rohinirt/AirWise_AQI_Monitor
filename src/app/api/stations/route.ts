import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { getStations, openAqConfigured } from '@/lib/openaq';

const Q = z.object({ lat: z.coerce.number().min(-90).max(90), lon: z.coerce.number().min(-180).max(180) });

/** GET /api/stations?lat=..&lon=..  ->  real monitoring stations near a point (needs OPENAQ_API_KEY). */
export async function GET(req: Request) {
  const g = guard(req, 40);
  if (g) return g;
  try {
    const u = new URL(req.url).searchParams;
    const q = Q.parse({ lat: u.get('lat'), lon: u.get('lon') });
    const configured = openAqConfigured();
    const stations = configured ? await getStations(Number(q.lat.toFixed(2)), Number(q.lon.toFixed(2))) : [];
    return ok({ configured, stations, source: 'OpenAQ v3 (includes CPCB stations)' }, 900);
  } catch (e) { return fail(e); }
}
