export interface AirNow {
  time: string;
  us_aqi: number;
  pm2_5: number | null;
  pm10: number | null;
  nitrogen_dioxide: number | null;
  ozone: number | null;
  sulphur_dioxide: number | null;
  carbon_monoxide: number | null;
}
export interface Weather {
  temperature_2m: number | null;
  relative_humidity_2m: number | null;
  wind_speed_10m: number | null;
  wind_direction_10m: number | null;
}
export interface DayAvg { d: string; avg: number }
export interface AirPayload {
  lat: number;
  lon: number;
  now: AirNow;
  /** Today's hourly US AQI, indexed by local hour 0-23 (null when missing). Hours after "now" are forecasts. */
  hourly: (number | null)[];
  nowHour: number;
  history: DayAvg[];
  weather: Weather;
  source: string;
  kind: 'model';
  fetchedAt: string;
}
export interface PlaceHit { name: string; region: string; lat: number; lon: number }
export interface Station {
  id: number; name: string; lat: number; lon: number; provider: string;
  pm25: number | null; pm10: number | null; usAqi: number | null; naqi: number | null;
  updated: string | null; stale: boolean; distKm: number;
}
export type PollutantKey = 'pm2_5' | 'pm10' | 'nitrogen_dioxide' | 'ozone' | 'sulphur_dioxide' | 'carbon_monoxide';
