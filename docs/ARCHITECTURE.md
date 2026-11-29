# Architecture

```
Browser (React client components)                 Next.js server (route handlers)                 Free data services
 AppProvider  --- /api/air ---------------------> getAir()  -- zod validate -- cache 15 min ---> Open-Meteo air quality + weather
 LocationSearch - /api/geocode, /api/reverse ---> searchCities(), reverseGeocode() ------------> Open-Meteo geocoding, Nominatim
 OutingPlanner -- /api/places, /api/stations ---> searchPlaces(), getStations() ---------------> Photon (OSM), OpenAQ v3
 Ask page ------- /api/assistant ---------------> getAir() -> grounding JSON -> Gemini -> zod validate (rules fallback)
```

## Three layers (as specified)

1. **Data retrieval**: `src/lib/openmeteo.ts`, `openaq.ts`, `places.ts`. Every response is validated with zod. Missing values stay `null`, never guessed.
2. **Deterministic processing**: `src/lib/aqi.ts` (bands, gauge position, PM2.5 to US AQI and India NAQI) and `src/lib/rules/*` (plan, indoor, outing, savings). Pure functions, fully unit tested.
3. **Gemini**: `src/app/api/assistant/route.ts`. It receives validated data and returns JSON that is validated again. If the key is missing or the call fails, `ruleAnswer()` answers from the same data.

## Key decisions

- **Server-side only keys.** The browser never sees a key. The assistant route fetches air data itself, so the model cannot be fed fake readings by a client.
- **Model vs measurement.** The payload carries `kind: 'model'`. The UI labels it, and real station readings (OpenAQ) are shown separately.
- **Privacy first.** Profile, family details and progress are stored in `localStorage`. Only coarse household roles and conditions are sent to the assistant, never names.
- **Caching.** Next.js data cache (`revalidate`) plus `Cache-Control: s-maxage` on every route. Coordinates are rounded so nearby users share cache entries.
- **Abuse control.** zod input validation on every route, per-IP rate limit, security headers in `next.config.mjs`.
- **No extra dependencies.** Charts and the gauge are plain SVG. Leaflet is used only for the map.

## Optional database (Supabase) later

```sql
create table profiles (user_id uuid primary key references auth.users, data jsonb not null, updated_at timestamptz default now());
create table progress (user_id uuid references auth.users, day date, needed int, done int, choices text[], primary key (user_id, day));
alter table profiles enable row level security; alter table progress enable row level security;
create policy "own rows" on profiles for all using (auth.uid() = user_id);
create policy "own rows" on progress for all using (auth.uid() = user_id);
```
