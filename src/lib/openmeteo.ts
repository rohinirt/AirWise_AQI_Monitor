import { z } from 'zod';
import { fetchJson, UpstreamError } from './http';
import type { AirPayload, DayAvg, PlaceHit } from './types';

const num = z.number().nullable();
const airSchema = z.object({
  current: z.object({ time: z.string(), us_aqi: num, pm10: num, pm2_5: num, nitrogen_dioxide: num, ozone: num, sulphur_dioxide: num, carbon_monoxide: num }),
  hourly: z.object({ time: z.array(z.string()), us_aqi: z.array(num) }),
});
const wxSchema = z.object({ current: z.object({ temperature_2m: num, relative_humidity_2m: num, wind_speed_10m: num, wind_direction_10m: num }) });
const geoSchema = z.object({
  results: z.array(z.object({ name: z.string(), latitude: z.number(), longitude: z.number(), admin1: z.string().optional(), admin2: z.string().optional(), country_code: z.string().optional() })).optional(),
});

/** Live air quality (CAMS model via Open-Meteo, 11-45 km grid) + weather. https://open-meteo.com/en/docs/air-quality-api */
export async function getAir(lat: number, lon: number): Promise<AirPayload> {
  const aq = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide&hourly=us_aqi&past_days=30&forecast_days=1&timezone=auto`;
  const wx = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m&timezone=auto`;
  const [a, w] = await Promise.all([fetchJson(aq), fetchJson(wx)]);
  const air = airSchema.parse(a);
  const weather = wxSchema.parse(w).current;
  if (air.current.us_aqi == null) throw new UpstreamError('No air quality data is available for this location', 404);

  const today = air.current.time.slice(0, 10);
  const hourly: (number | null)[] = Array(24).fill(null);
  const byDay = new Map<string, number[]>();
  air.hourly.time.forEach((t, i) => {
    const v = air.hourly.us_aqi[i];
    const d = t.slice(0, 10);
    if (d === today) hourly[Number(t.slice(11, 13))] = v == null ? null : Math.round(v);
    else if (v != null) byDay.set(d, [...(byDay.get(d) ?? []), v]);
  });
  const history: DayAvg[] = [...byDay.entries()]
    .filter(([, v]) => v.length >= 18)
    .sort(([x], [y]) => (x < y ? -1 : 1))
    .map(([d, v]) => ({ d, avg: Math.round(v.reduce((s, x) => s + x, 0) / v.length) }));

  return {
    lat, lon,
    now: { ...air.current, us_aqi: Math.round(air.current.us_aqi) },
    hourly, nowHour: Number(air.current.time.slice(11, 13)), history, weather,
    source: 'Open-Meteo Air Quality API (Copernicus CAMS model)', kind: 'model', fetchedAt: new Date().toISOString(),
  };
}

/** City search for the location bar (Open-Meteo geocoding, no key). */
export async function searchCities(q: string): Promise<PlaceHit[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json&countryCode=IN`;
  const data = geoSchema.parse(await fetchJson(url, { revalidate: 86400 }));
  return (data.results ?? []).map((r) => ({ name: r.name, region: [r.admin2 ?? r.admin1, 'India'].filter(Boolean).join(', '), lat: r.latitude, lon: r.longitude }));
}
