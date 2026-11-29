# AirWise

**A personal air-quality assistant for everyday decisions.**

AirWise helps people understand local air pollution and make practical
choices about outdoor activities, commuting, household air quality and
lower-emission routines. It combines monitoring-station data, location
context, household preferences and a Gemini-powered conversational
assistant.

Built for the **Google for Developers PromptWars** challenge.

## Product overview

AirWise is designed around a simple idea: air-quality information is
most useful when it helps people decide what to do next.

  -----------------------------------------------------------------------
  Section                             What it provides
  ----------------------------------- -----------------------------------
  **Air Today**                       Selected-location air quality, CPCB
                                      NAQI, pollutant concentrations,
                                      station details and weather
                                      context.

  **Daily Plan**                      Actions based on current CPCB NAQI
                                      and the user's commute, routine and
                                      household profile.

  **Home Air**                        Household assessment and
                                      room-by-room guidance for reducing
                                      indoor pollution sources.

  **Air Map**                         Nearby CPCB monitoring stations,
                                      station-level NAQI, place search
                                      and an outing planner.

  **Ask AirWise**                     Gemini-powered assistant explaining
                                      current station data and answering
                                      practical air-quality questions.

  **Progress**                        Personal action tracking and
                                      estimated transport-related fuel,
                                      cost and CO₂ savings.
  -----------------------------------------------------------------------

## Key features

### Live air-quality information

AirWise retrieves real-time monitoring-station records published by the
Central Pollution Control Board (CPCB) through India's Open Government
Data platform, data.gov.in.

-   Groups pollutant records by monitoring station.
-   Displays available pollutant concentrations, update timestamp,
    station location and distance from the selected location when
    coordinates are available.
-   Calculates an indicative station-level **India CPCB National Air
    Quality Index (NAQI)** using CPCB pollutant concentration
    breakpoints.
-   Identifies the highest eligible pollutant sub-index as the primary
    pollutant.
-   Flags older readings and does not treat missing readings as clean
    air.

AirWise uses the six CPCB NAQI categories:

    NAQI range Category
  ------------ --------------
         0--50 Good
       51--100 Satisfactory
      101--200 Moderate
      201--300 Poor
      301--400 Very Poor
      401--500 Severe

A station NAQI is calculated only when at least three eligible pollutant
readings are available, including PM2.5 or PM10. If the required data is
incomplete, NAQI is shown as unavailable.

### Gemini-powered Ask AirWise

The conversational assistant is the main GenAI experience.

Users can ask questions such as: - What does the current CPCB NAQI mean
for my day? - Is it a good time for a morning walk? - How can I reduce
pollution inside my home? - What precautions should children take? -
Should I use my scooter or public transport? - Which pollutant is
driving the station's NAQI?

For each question, the server retrieves CPCB station data and provides
Gemini with the available NAQI, category, pollutant concentrations,
station name, timestamp, location and relevant household preferences.

Gemini generates an explanation and practical recommendations. Responses
are structured into an answer, the reason behind it and the data basis.

The assistant is designed not to invent AQI values, pollutant readings,
trends or forecasts. If Gemini is not configured or its request fails, a
deterministic rules-based assistant provides a fallback response using
the same CPCB data.

### Personalised daily planning

The Daily Plan uses current CPCB NAQI and the user's optional profile,
including commute mode and typical timings, work setting, exercise
preferences, household members and relevant sensitivity information.

Recommendations are grouped into morning, afternoon, evening and night.
Users can mark actions as completed. The CPCB feed used by the
application does not provide an hourly forecast, so the plan does not
claim to identify future clean-air hours.

### Indoor air guidance

The Home Air section considers household details such as room size,
number of occupants, cooking fuel, ventilation, kitchen exhaust,
purifier availability, road-facing windows, indoor burning sources and
budget.

It provides practical guidance for the bedroom, kitchen, living room and
workspace, with a room-by-room checklist. Recommendations focus on
source control, ventilation choices, damp cleaning and appropriate
filtration.

### Neighbourhood map and sustainable alternatives

The Air Map displays CPCB monitoring stations with available coordinates
and a calculable NAQI. Station markers represent monitoring locations,
not street-level measurements.

The page also includes place search and an outing-planning experience,
plus a transport comparison calculator. Users can compare a personal
vehicle journey with alternatives such as metro, bus, carpool, cycling
or walking.

### Personal progress

Progress tracks completed clean-air actions and user-entered trip
substitutions. Fuel, fuel-cost and CO₂ figures are estimates based on
stated vehicle and transport assumptions; they are not direct
measurements of pollution reduction.

## Application architecture

AirWise uses the Next.js App Router. The browser handles the interactive
experience and local preferences, while server-side API routes retrieve
and validate external data and call Gemini.

``` mermaid
flowchart TD
    U[User] --> UI[Next.js React application]
    UI --> STATE[AppProvider and browser profile]
    UI --> API[Next.js API routes]

    API --> CPCB[CPCB data.gov.in]
    API --> WX[Open-Meteo weather]
    API --> GEO[Open-Meteo geocoding]
    API --> OSM[Nominatim and Photon]
    API --> VALID[Validation and data processing]

    CPCB --> VALID
    WX --> VALID
    GEO --> VALID
    OSM --> VALID

    VALID --> AIR[Air quality payload and station data]
    AIR --> UI
    AIR --> RULES[Deterministic recommendation rules]
    AIR --> GEMINI[Google Gemini API]
    STATE --> GEMINI
    RULES --> UI
    GEMINI --> UI
```

### Architecture layers

**Presentation layer** - `src/app/` contains application pages and
server API routes. - `src/components/` contains shared interface
components, navigation, data cards, forms, maps and the application
shell. - `src/components/AppProvider.tsx` manages the selected location
and shared air-quality state in the client.

**API and integration layer** - `src/app/api/air/route.ts` retrieves
CPCB station data and weather, then returns the main air-quality
payload. - `src/app/api/cpcb/route.ts` and
`src/app/api/stations/route.ts` expose CPCB station information. -
`src/app/api/assistant/route.ts` retrieves CPCB data for a question and
calls Gemini when configured. - Other API routes provide city search,
reverse geocoding and nearby place search.

External API keys are read on the server and are not exposed as public
frontend variables.

**Data processing layer** - `src/lib/cpcb.ts` requests and validates
CPCB records from data.gov.in. - `src/lib/cpcb-core.ts` groups pollutant
records by station, parses timestamps, validates measurements and
calculates pollutant sub-indices and NAQI. - `src/lib/aqi.ts` provides
CPCB category bands, labels, colours and display helpers. -
`src/lib/types.ts` defines shared application data structures.

**Recommendation and AI layer** - `src/lib/rules/` contains
deterministic logic for assistant fallback responses, daily plans,
indoor recommendations and transport-impact estimates. - The assistant
API sends validated CPCB station information and relevant household
context to Google Gemini. - Gemini interprets the supplied context and
explains actions; it does not generate environmental measurements.

**User preference storage**

Location, household profile and activity progress are stored locally in
the browser. The current implementation does not require a user account
or cloud database.

## Data sources and integrations

  -----------------------------------------------------------------------
  Service                             Use in AirWise
  ----------------------------------- -----------------------------------
  **CPCB via data.gov.in**            Real-time air-quality
                                      monitoring-station pollutant
                                      records used for station-level CPCB
                                      NAQI.

  **Open-Meteo Weather API**          Current temperature, humidity and
                                      wind context. It is not used as an
                                      air-quality or AQI source.

  **Open-Meteo Geocoding API**        Search for Indian cities and
                                      locations.

  **OpenStreetMap Nominatim**         Reverse geocoding for GPS
                                      coordinates.

  **Photon / OpenStreetMap**          Nearby place search for the outing
                                      planner.

  **Google Gemini API**               Conversational explanations and
                                      personalised air-quality guidance.

  **OpenStreetMap map data**          Map display and geographic context.
  -----------------------------------------------------------------------

## Technology stack

-   **Framework:** Next.js 15, React 19
-   **Language:** TypeScript
-   **AI:** Google Gemini API through `@google/genai`
-   **Validation:** Zod
-   **Maps:** Leaflet and React Leaflet
-   **Styling:** CSS and shared design tokens
-   **Testing:** Vitest and Playwright
-   **Deployment:** Vercel-compatible Next.js application

## Environment configuration

The application uses server-side environment variables:

  -----------------------------------------------------------------------
  Variable                            Purpose
  ----------------------------------- -----------------------------------
  `DATAGOV_API_KEY`                   Access to the CPCB real-time
                                      air-quality dataset on data.gov.in.

  `GEMINI_API_KEY`                    Enables Gemini-powered answers in
                                      Ask AirWise.

  `GEMINI_MODEL`                      Optional Gemini model override. The
                                      application defaults to
                                      `gemini-2.5-flash`.

  `CONTACT_EMAIL`                     Contact identifier used in the
                                      Nominatim request User-Agent.
  -----------------------------------------------------------------------

Secrets must remain on the server and must not be committed to the
repository or exposed through `NEXT_PUBLIC_` variables.

## Data interpretation and limitations

-   CPCB records are monitoring-station measurements. A station does not
    represent every street, home or an individual's personal exposure.
-   The application calculates an indicative station-level NAQI from the
    latest available pollutant averages in the data.gov.in feed. It
    should not be confused with a personal exposure reading or
    necessarily with an official city-wide 24-hour bulletin.
-   Station readings may be delayed or incomplete. AirWise displays the
    available update time and flags stale records.
-   The CPCB feed used here does not provide hourly air-quality
    forecasts or a 30-day air-quality history. AirWise does not present
    those as CPCB observations.
-   Weather information comes from Open-Meteo and is kept separate from
    CPCB air-quality measurements.
-   Transport savings and CO₂ values are estimates based on user-entered
    journeys and documented assumptions.
-   AirWise provides general educational guidance and is not a medical
    diagnostic tool or a substitute for professional medical advice.

## Repository structure

``` text
.
├── public/                 Static assets
├── src/
│   ├── app/
│   │   ├── api/            Server-side API routes
│   │   ├── air-map/        Neighbourhood map and outing planner
│   │   ├── ask/            Ask AirWise assistant interface
│   │   ├── daily-plan/     Personalised daily planner
│   │   ├── home-air/       Indoor air coach
│   │   ├── progress/       Personal progress and impact estimates
│   │   └── page.tsx        Air Today dashboard
│   ├── components/         Shared UI and application components
│   └── lib/
│       ├── rules/          Recommendation and impact logic
│       ├── aqi.ts          CPCB NAQI categories and display helpers
│       ├── cpcb-core.ts    Station grouping and NAQI calculations
│       ├── cpcb.ts         CPCB data access and validation
│       ├── openmeteo.ts    Weather and city geocoding
│       ├── places.ts       Place search and reverse geocoding
│       └── types.ts        Shared TypeScript types
├── package.json
└── README.md
```

## Project

**AirWise --- Today's Air, Made Simple.**

Created for the Google for Developers PromptWars challenge.
