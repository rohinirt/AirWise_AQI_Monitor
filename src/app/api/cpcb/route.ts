import { z } from 'zod';
import { fail, guard, ok } from '@/lib/api';
import { cpcbConfigured, getCpcbStations } from '@/lib/cpcb';

const name = z.string().trim().min(2).max(60).regex(/^[\p{L}\s.'-]+$/u);
const Q = z.object({ city: name, alt: name.optional(), lat: z.coerce.number().min(-90).max(90).optional(), lon: z.coerce.number().min(-180).max(180).optional() });

/** GET /api/cpcb?city=Hyderabad&alt=Telangana&lat=..&lon=..  ->  real CPCB station readings for a city (needs DATAGOV_API_KEY). */
export async function GET(req: Request) {
  const g = guard(req, 40);
  if (g) return g;
  try {
    const u = new URL(req.url).searchParams;
    const q = Q.parse({ city: u.get('city'), alt: u.get('alt') ?? undefined, lat: u.get('lat') ?? undefined, lon: u.get('lon') ?? undefined });
    const configured = cpcbConfigured();
    const r = configured ? await getCpcbStations([q.city, ...(q.alt ? [q.alt] : [])], q.lat, q.lon) : { stations: [], city: null };
    return ok({ configured, city: r.city, stations: r.stations, source: 'Central Pollution Control Board (CPCB) via data.gov.in', fetchedAt: new Date().toISOString() }, 900);
  } catch (e) { return fail(e); }
}
