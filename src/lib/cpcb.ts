import { z } from 'zod';
import { buildStations, type CpcbStation } from './cpcb-core';
import { haversineKm } from './geo';
import { fetchJson, UpstreamError } from './http';

/**
 * Real monitoring-station readings from India's CPCB, published on data.gov.in (Open Government Data, India).
 * Dataset: "Real time Air Quality Index from various locations". Needs a free key in DATAGOV_API_KEY.
 * Docs: https://www.data.gov.in/resource/real-time-air-quality-index-various-locations
 */
const RESOURCE = '3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69';
export const cpcbConfigured = () => Boolean(process.env.DATAGOV_API_KEY);

const val = z.union([z.string(), z.number()]).nullish();
// The feed has used both pollutant_avg and avg_value style names, so both are accepted.
const rec = z.object({
  station: z.string(), pollutant_id: z.string(), city: z.string().nullish(), state: z.string().nullish(), last_update: z.string().nullish(),
  pollutant_avg: val, pollutant_min: val, pollutant_max: val, avg_value: val, min_value: val, max_value: val, latitude: val, longitude: val,
}).passthrough();
const resp = z.object({ records: z.array(rec).default([]) }).passthrough();

/** CPCB spells some cities differently from search results. */
const ALIASES: Record<string, string[]> = {
  bengaluru: ['Bengaluru', 'Bangalore'], bangalore: ['Bengaluru', 'Bangalore'], gurugram: ['Gurugram', 'Gurgaon'], gurgaon: ['Gurugram', 'Gurgaon'],
  thiruvananthapuram: ['Thiruvananthapuram', 'Trivandrum'], visakhapatnam: ['Visakhapatnam', 'Vizag'], 'new delhi': ['Delhi'],
};

async function fetchFeed(url: string) {
  try { return resp.parse(await fetchJson(url, { revalidate: 900, timeoutMs: 15000 })); }
  catch (e) {
    // fetchJson reports upstream HTTP failures as "Upstream service returned <status>".
    if (e instanceof UpstreamError && /returned (401|403)/.test(e.message)) throw new UpstreamError('The data.gov.in key was not accepted. Check DATAGOV_API_KEY.', 502);
    throw e;
  }
}

export interface CpcbResult { stations: CpcbStation[]; city: string | null }

export async function getCpcbStations(names: string[], lat?: number, lon?: number): Promise<CpcbResult> {
  const key = process.env.DATAGOV_API_KEY;
  if (!key) return { stations: [], city: null };
  const tried = new Set<string>();
  for (const n of names) {
    for (const c of ALIASES[n.trim().toLowerCase()] ?? [n.trim()]) {
      if (!c || tried.has(c.toLowerCase())) continue;
      tried.add(c.toLowerCase());
      const url = `https://api.data.gov.in/resource/${RESOURCE}?api-key=${encodeURIComponent(key)}&format=json&limit=500&filters[city]=${encodeURIComponent(c)}`;
      const data = await fetchFeed(url);
      if (!data.records.length) continue;
      const stations = buildStations(data.records.map((r) => ({
        station: r.station, city: r.city, state: r.state, last_update: r.last_update, pollutant_id: r.pollutant_id,
        avg: r.pollutant_avg ?? r.avg_value, min: r.pollutant_min ?? r.min_value, max: r.pollutant_max ?? r.max_value, lat: r.latitude, lon: r.longitude,
      })), Date.now());
      if (lat != null && lon != null) for (const s of stations) if (s.lat != null && s.lon != null) s.distKm = Math.round(haversineKm(lat, lon, s.lat, s.lon) * 10) / 10;
      stations.sort((a, b) => Number(a.stale) - Number(b.stale) || (a.distKm ?? 1e9) - (b.distKm ?? 1e9) || a.station.localeCompare(b.station));
      return { stations, city: c };
    }
  }
  return { stations: [], city: null };
}
