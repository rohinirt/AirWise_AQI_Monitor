import { z } from 'zod';
import { pm25ToNaqi, pm25ToUsAqi } from './aqi';
import { haversineKm } from './geo';
import { fetchJson } from './http';
import type { Station } from './types';

const BASE = 'https://api.openaq.org/v3';
const loc = z.object({
  results: z.array(z.object({
    id: z.number(),
    name: z.string().nullable().optional(),
    coordinates: z.object({ latitude: z.number(), longitude: z.number() }).nullable().optional(),
    provider: z.object({ name: z.string().optional() }).nullable().optional(),
    sensors: z.array(z.object({ id: z.number(), parameter: z.object({ name: z.string() }).optional() })).optional(),
    datetimeLast: z.object({ utc: z.string() }).nullable().optional(),
  })),
});
const latest = z.object({ results: z.array(z.object({ value: z.number().nullable(), sensorsId: z.number(), datetime: z.object({ utc: z.string() }).optional() })) });

export const openAqConfigured = () => Boolean(process.env.OPENAQ_API_KEY);

/**
 * Real monitoring-station readings from OpenAQ v3 (includes India's CPCB stations).
 * Needs a free key in OPENAQ_API_KEY. Only PM2.5 and PM10 are used so units never need converting.
 * Docs: https://docs.openaq.org
 */
export async function getStations(lat: number, lon: number, max = 8): Promise<Station[]> {
  const key = process.env.OPENAQ_API_KEY;
  if (!key) return [];
  const headers = { 'X-API-Key': key };
  const d = 0.3;
  const list = loc.parse(await fetchJson(`${BASE}/locations?bbox=${lon - d},${lat - d},${lon + d},${lat + d}&limit=40`, { headers, revalidate: 1800 }));
  const near = list.results
    .filter((l) => l.coordinates && l.datetimeLast && Date.now() - Date.parse(l.datetimeLast.utc) < 48 * 3600_000)
    .map((l) => ({ l, dist: haversineKm(lat, lon, l.coordinates!.latitude, l.coordinates!.longitude) }))
    .sort((a, b) => a.dist - b.dist)
    .slice(0, max);

  const settled = await Promise.allSettled(near.map(({ l }) => fetchJson(`${BASE}/locations/${l.id}/latest?limit=100`, { headers, revalidate: 900 })));
  const out: Station[] = [];
  near.forEach(({ l, dist }, i) => {
    const r = settled[i];
    if (r.status !== 'fulfilled') return;
    const parsed = latest.safeParse(r.value);
    if (!parsed.success) return;
    const names = new Map((l.sensors ?? []).map((s) => [s.id, s.parameter?.name ?? '']));
    let pm25: number | null = null, pm10: number | null = null, updated: string | null = null;
    for (const x of parsed.data.results) {
      const p = names.get(x.sensorsId);
      if (x.value == null || x.value < 0) continue;
      if (p === 'pm25') pm25 = x.value;
      if (p === 'pm10') pm10 = x.value;
      if (x.datetime && (!updated || x.datetime.utc > updated)) updated = x.datetime.utc;
    }
    if (pm25 == null && pm10 == null) return;
    out.push({
      id: l.id, name: l.name ?? `Station ${l.id}`, lat: l.coordinates!.latitude, lon: l.coordinates!.longitude, provider: l.provider?.name ?? 'OpenAQ',
      pm25, pm10, usAqi: pm25 == null ? null : pm25ToUsAqi(pm25), naqi: pm25 == null ? null : pm25ToNaqi(pm25),
      updated, stale: !updated || Date.now() - Date.parse(updated) > 6 * 3600_000, distKm: Math.round(dist * 10) / 10,
    });
  });
  return out;
}
