import type { PlaceType } from '../places';
import type { Hourly } from './plan';

export interface PlaceMeta { label: string; kind: 'active' | 'outdoor' | 'mixed'; tip: string }
export const PLACE_META: Record<PlaceType, PlaceMeta> = {
  mall: { label: 'Mall', kind: 'mixed', tip: 'Use the metro if you can, and park in covered parking.' },
  sight: { label: 'Sightseeing', kind: 'outdoor', tip: 'Take breaks indoors where you can, and carry water.' },
  park: { label: 'Park or promenade', kind: 'active', tip: 'Keep the pace gentle and stay away from busy roads.' },
  exercise: { label: 'Sports or exercise', kind: 'active', tip: 'Keep effort moderate, and move indoors if AQI rises.' },
  office: { label: 'Office or work', kind: 'mixed', tip: 'Keep car windows closed in rush hour.' },
  transit: { label: 'Travel hub', kind: 'mixed', tip: 'Allow time for indoor waiting areas, and keep a mask handy.' },
  restaurant: { label: 'Restaurant', kind: 'mixed', tip: 'Sit indoors on higher-AQI days.' },
  market: { label: 'Market', kind: 'outdoor', tip: 'Keep the visit short, and carry a well-fitted mask on high-AQI days.' },
  school: { label: 'School or college', kind: 'outdoor', tip: 'Keep waiting time outdoors short, and switch the engine off while you wait.' },
  hospital: { label: 'Hospital or clinic', kind: 'mixed', tip: 'Plan the trip for the cleaner hour if the visit is not urgent.' },
  temple: { label: 'Place of worship', kind: 'outdoor', tip: 'Keep outdoor queues short, and take breaks indoors.' },
  area: { label: 'Area', kind: 'outdoor', tip: 'Pick the cleaner hour for outdoor errands.' },
  other: { label: 'Outing', kind: 'outdoor', tip: 'Take breaks indoors where you can.' },
};
const LIMIT = { active: 100, outdoor: 125, mixed: 150 } as const;

export interface Alternative { name: string; aqi: number; distKm: number }
export interface TripInput { type: PlaceType; hourly: Hourly; hour: number; nowHour: number; sensitive: boolean; referenceAqi?: number; alternatives?: Alternative[] }
export interface TripResult {
  status: 'ok' | 'care' | 'avoid' | 'none'; aqi: number | null; limit: number; meta: PlaceMeta;
  altTime: { hour: number; aqi: number } | null; altPlace: Alternative | null;
}

/** "Is it fine to go there at that hour?" Thresholds depend on how active the plan is, and tighten for sensitive households. */
export function evaluateTrip(i: TripInput): TripResult {
  const meta = PLACE_META[i.type] ?? PLACE_META.other;
  const limit = LIMIT[meta.kind] - (i.sensitive ? 25 : 0);
  const a = i.hourly[i.hour];
  if (a == null) return { status: 'none', aqi: null, limit, meta, altTime: null, altPlace: null };
  const status = a <= limit ? 'ok' : a <= limit + 25 ? 'care' : 'avoid';
  let altTime: TripResult['altTime'] = null, altPlace: Alternative | null = null;
  if (status !== 'ok') {
    for (let h = Math.max(6, i.nowHour); h <= 22; h++) { const v = i.hourly[h]; if (v != null && (!altTime || v < altTime.aqi)) altTime = { hour: h, aqi: v }; }
    if (altTime && !(altTime.hour !== i.hour && altTime.aqi <= a - 8 && altTime.aqi <= a * 0.92)) altTime = null;
    const ref = i.referenceAqi ?? a;
    for (const c of i.alternatives ?? []) if (c.distKm <= 30 && (!altPlace || c.aqi < altPlace.aqi)) altPlace = c;
    if (altPlace && !(altPlace.aqi <= ref - 8 && altPlace.aqi <= ref * 0.92)) altPlace = null;
  }
  return { status, aqi: a, limit, meta, altTime, altPlace };
}
