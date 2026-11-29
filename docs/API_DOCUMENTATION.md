# API documentation

All routes validate input with zod, are rate limited per IP, and return `{ "error": "..." }` with a proper status on failure.

| Route | Query / body | Returns | Upstream |
|---|---|---|---|
| `GET /api/air` | `lat`, `lon` | `AirPayload`: `now`, `hourly[24]`, `nowHour`, `history[]`, `weather`, `source`, `kind: "model"` | Open-Meteo Air Quality + Forecast |
| `GET /api/geocode` | `q` (2-60 chars) | `[{ name, region, lat, lon }]` | Open-Meteo Geocoding (India) |
| `GET /api/reverse` | `lat`, `lon` | `{ name, region }` | Nominatim reverse |
| `GET /api/places` | `q`, `lat`, `lon` | `[{ name, region, lat, lon, type }]` within 40 km | Photon |
| `GET /api/stations` | `lat`, `lon` | `{ configured, stations[], source }` | OpenAQ v3 (needs `OPENAQ_API_KEY`) |
| `POST /api/assistant` | `{ question, lat, lon, place?, household? }` | `{ answer, why, basis[], mode: "gemini" \| "rules", usAqi, updated }` | Open-Meteo + Gemini |

## Data notes

- `us_aqi` is the US EPA scale as computed by Open-Meteo from CAMS model data. Hours after `nowHour` are forecasts.
- Stations: only PM2.5 and PM10 are used (no unit conversion). `usAqi` uses the 2024 US EPA PM2.5 breakpoints. `naqi` is the India NAQI PM2.5 sub-index, indicative because it is based on the latest reading, not a 24-hour average.
- Readings older than 6 hours are flagged `stale`. Readings older than 48 hours are dropped.
- The WHO 2021 24-hour guideline values (PM2.5 15, PM10 45, NO₂ 25, O₃ 100, SO₂ 40, CO 4000 µg/m³) are the "normal" marks on the bars.
