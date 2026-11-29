import type { PollutantKey } from './types';

export interface Band { max: number; name: string; short: string; range: string; color: string; advice: string }

export const BANDS: Band[] = [
  { max: 50, name: 'Good', short: 'Good', range: '0–50', color: '#22c55e', advice: 'Air is satisfactory for most people.' },
  { max: 100, name: 'Moderate', short: 'Moderate', range: '51–100', color: '#eab308', advice: 'Unusually sensitive people should reduce long outdoor exertion.' },
  { max: 150, name: 'Unhealthy for sensitive groups', short: 'Sensitive groups', range: '101–150', color: '#f97316', advice: 'Children, older adults and people with heart or lung conditions should cut back on outdoor exertion.' },
  { max: 200, name: 'Unhealthy', short: 'Unhealthy', range: '151–200', color: '#ef4444', advice: 'Everyone may start to feel effects, so limit prolonged outdoor activity.' },
  { max: 300, name: 'Very unhealthy', short: 'Very unhealthy', range: '201–300', color: '#a855f7', advice: 'Avoid strenuous outdoor activity and stay indoors where possible.' },
  { max: Infinity, name: 'Hazardous', short: 'Hazardous', range: '301+', color: '#be123c', advice: 'Avoid outdoor exposure and keep windows closed.' },
];

export const bandFor = (v: number): Band => BANDS.find((b) => v <= b.max) ?? BANDS[BANDS.length - 1];

const EDGES = [0, 50, 100, 150, 200, 300, 500];

/** Position (0..1) of an AQI value on the gauge. Each of the six bands gets an equal share of the arc. */
export function gaugeFraction(v: number): number {
  const x = Math.max(0, Math.min(500, v));
  let i = 0;
  while (i < 5 && x > EDGES[i + 1]) i++;
  return (i + (x - EDGES[i]) / (EDGES[i + 1] - EDGES[i])) / 6;
}

/** WHO 2021 air quality guideline values (24-hour), in µg/m³. Used as the "normal" reference on the bars. */
export const WHO_24H: Record<PollutantKey, { label: string; limit: number }> = {
  pm2_5: { label: 'PM2.5', limit: 15 },
  pm10: { label: 'PM10', limit: 45 },
  nitrogen_dioxide: { label: 'NO₂', limit: 25 },
  ozone: { label: 'O₃', limit: 100 },
  sulphur_dioxide: { label: 'SO₂', limit: 40 },
  carbon_monoxide: { label: 'CO', limit: 4000 },
};

export function ratioLevel(r: number): 1 | 2 | 3 | 4 | 5 {
  return r <= 1 ? 1 : r <= 2 ? 2 : r <= 3 ? 3 : r <= 5 ? 4 : 5;
}
export const ratioColor = (r: number) => (r <= 1 ? '#4ade80' : r <= 2 ? '#facc15' : r <= 3 ? '#fb923c' : r <= 5 ? '#f87171' : '#c084fc');

type Bp = [number, number, number, number]; // concLow, concHigh, aqiLow, aqiHigh
function interpolate(c: number, table: Bp[]): number {
  for (const [cl, ch, il, ih] of table) {
    if (c <= ch) return Math.round(((ih - il) / (ch - cl)) * (Math.max(c, cl) - cl) + il);
  }
  return 500;
}

/** US EPA PM2.5 sub-index (2024 breakpoints, µg/m³). */
const PM25_US: Bp[] = [[0, 9.0, 0, 50], [9.1, 35.4, 51, 100], [35.5, 55.4, 101, 150], [55.5, 125.4, 151, 200], [125.5, 225.4, 201, 300], [225.5, 500.4, 301, 500]];
export const pm25ToUsAqi = (c: number) => interpolate(Math.floor(c * 10) / 10, PM25_US);

/** India CPCB National AQI, PM2.5 sub-index (indicative, based on the latest reading). */
const PM25_NAQI: Bp[] = [[0, 30, 0, 50], [31, 60, 51, 100], [61, 90, 101, 200], [91, 120, 201, 300], [121, 250, 301, 400], [251, 380, 401, 500]];
export const pm25ToNaqi = (c: number) => interpolate(Math.round(c), PM25_NAQI);

export const NAQI_BANDS = ['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very poor', 'Severe'];
export const naqiCategory = (v: number) => NAQI_BANDS[v <= 50 ? 0 : v <= 100 ? 1 : v <= 200 ? 2 : v <= 300 ? 3 : v <= 400 ? 4 : 5];

export const dirName = (deg: number | null) => (deg == null ? '–' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(deg / 45) % 8]);
export const fmtHour = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'am' : 'pm'}`;
export const round1 = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '–' : String(Math.round(x * 10) / 10));
