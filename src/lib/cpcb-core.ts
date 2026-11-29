/**
 * Pure helpers for India's CPCB real-time station feed (data.gov.in).
 * No imports, so they are easy to unit test.
 * NAQI = National Air Quality Index. Breakpoints follow CPCB's published table; values are µg/m³ except CO (mg/m³).
 */
export type PolKey = 'pm25' | 'pm10' | 'no2' | 'o3' | 'so2' | 'co' | 'nh3';
export const NAQI_CATEGORIES = ['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very poor', 'Severe'] as const;
export const NAQI_COLORS = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444', '#9f1239'];

/** Upper concentration edge of each of the six NAQI bands. */
const EDGES: Record<PolKey, number[]> = {
  pm25: [30, 60, 90, 120, 250, 380],
  pm10: [50, 100, 250, 350, 430, 600],
  no2: [40, 80, 180, 280, 400, 800],
  o3: [50, 100, 168, 208, 748, 1000],
  so2: [40, 80, 380, 800, 1600, 2400],
  co: [1, 2, 10, 17, 34, 50],
  nh3: [200, 400, 800, 1200, 1800, 2400],
};
const I_LOW = [0, 50, 100, 200, 300, 400];
const I_HIGH = [50, 100, 200, 300, 400, 500];
/** Anything above these is treated as an instrument fault, not a reading. */
const MAX_VALID: Record<PolKey, number> = { pm25: 2000, pm10: 3000, no2: 2000, o3: 2000, so2: 3000, co: 200, nh3: 5000 };

const IDS: Record<string, PolKey> = { 'PM2.5': 'pm25', PM10: 'pm10', NO2: 'no2', NH3: 'nh3', SO2: 'so2', CO: 'co', OZONE: 'o3', O3: 'o3' };

export function subIndex(p: PolKey, c: number): number {
  const e = EDGES[p];
  for (let i = 0; i < 6; i++) {
    if (c <= e[i]) {
      const lo = i ? e[i - 1] : 0;
      return I_LOW[i] + ((c - lo) * (I_HIGH[i] - I_LOW[i])) / (e[i] - lo);
    }
  }
  return 500;
}
export const naqiBand = (v: number): number => (v <= 50 ? 0 : v <= 100 ? 1 : v <= 200 ? 2 : v <= 300 ? 3 : v <= 400 ? 4 : 5);

/** Numbers arrive as strings, and "NA" means no data. */
export function toNum(v: unknown): number | null {
  if (v == null) return null;
  const x = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(x) ? x : null;
}

/** "29-11-2026 01:00:00" (India time) -> ISO string with +05:30. Returns null if it can't be read. */
export function parseStamp(s: string | null | undefined): string | null {
  if (!s) return null;
  const m = s.trim().match(/^(\d{2})-(\d{2})-(\d{4})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6] ?? '00'}+05:30`;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

export interface RawRow {
  station: string; city?: string | null; state?: string | null; last_update?: string | null; pollutant_id: string;
  avg?: unknown; min?: unknown; max?: unknown; lat?: unknown; lon?: unknown;
}
export interface CpcbStation {
  station: string; city: string; state: string; updated: string | null; stale: boolean;
  lat: number | null; lon: number | null;
  /** CPCB NAQI computed from the station's latest readings; null when fewer than 3 pollutants (or no PM) are reported. */
  aqi: number | null; category: string | null; primary: string | null; pollutants: number;
  values: Partial<Record<PolKey, number>>;
  distKm?: number;
}

const inIndia = (lat: number | null, lon: number | null) => lat != null && lon != null && lat > 6 && lat < 38 && lon > 67 && lon < 98;
const LABEL: Record<PolKey, string> = { pm25: 'PM2.5', pm10: 'PM10', no2: 'NO₂', o3: 'O₃', so2: 'SO₂', co: 'CO', nh3: 'NH₃' };

/** Group the feed's one-row-per-pollutant records into one object per station. */
export function buildStations(rows: RawRow[], nowMs: number, staleHours = 6): CpcbStation[] {
  const by = new Map<string, { city: string; state: string; values: Partial<Record<PolKey, number>>; updated: string | null; lat: number | null; lon: number | null }>();
  for (const r of rows) {
    const p = IDS[String(r.pollutant_id).trim().toUpperCase()];
    if (!p || !r.station) continue;
    const avg = toNum(r.avg), mn = toNum(r.min), mx = toNum(r.max);
    const v = avg ?? (mn != null && mx != null ? (mn + mx) / 2 : null);
    if (v == null || v < 0 || v > MAX_VALID[p]) continue;
    const s = by.get(r.station) ?? { city: r.city ?? '', state: r.state ?? '', values: {}, updated: null, lat: null, lon: null };
    s.values[p] = v;
    const u = parseStamp(r.last_update);
    if (u && (!s.updated || Date.parse(u) > Date.parse(s.updated))) s.updated = u;
    const la = toNum(r.lat), lo = toNum(r.lon);
    if (inIndia(la, lo)) { s.lat = la; s.lon = lo; }
    by.set(r.station, s);
  }
  const out: CpcbStation[] = [];
  for (const [station, s] of by) {
    const subs = (Object.entries(s.values) as [PolKey, number][]).map(([k, v]) => [k, subIndex(k, v)] as const);
    const hasPm = s.values.pm25 != null || s.values.pm10 != null;
    const ok = subs.length >= 3 && hasPm;
    const top = ok ? subs.reduce((a, b) => (b[1] > a[1] ? b : a)) : null;
    const aqi = top ? Math.round(top[1]) : null;
    out.push({
      station, city: s.city, state: s.state, updated: s.updated,
      stale: !s.updated || nowMs - Date.parse(s.updated) > staleHours * 3600_000,
      lat: s.lat, lon: s.lon, aqi, category: aqi == null ? null : NAQI_CATEGORIES[naqiBand(aqi)],
      primary: top ? LABEL[top[0]] : null, pollutants: subs.length, values: s.values,
    });
  }
  return out;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const a = [...xs].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2);
}
