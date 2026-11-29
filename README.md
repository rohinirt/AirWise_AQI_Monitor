# AirWise

A personal air quality assistant for people in India. It does not just show an AQI number. It tells you what to do about it:
live conditions, a personalised daily plan, indoor air coaching, an air map with an outing checker, and a Gemini-powered assistant
that explains live data without ever inventing it.

Built for the Google for Developers PromptWars challenge.

## What is real in this app

| Feature | Data source | Key needed? |
|---|---|---|
| AQI, pollutants, hourly forecast, 30-day history | Open-Meteo Air Quality API (Copernicus CAMS model) | No |
| Weather | Open-Meteo Forecast API | No |
| City search | Open-Meteo Geocoding API | No |
| GPS naming | OpenStreetMap Nominatim (reverse) | No |
| Place search for the outing checker | Photon (OpenStreetMap data) | No |
| Real monitoring stations (includes CPCB) | OpenAQ v3 | Free key (optional) |
| AI explanations | Google Gemini API | Free key (needed for AI mode) |

Air values are never produced by AI. The server fetches the data, validates it with zod, and only then passes it to Gemini.
Without a Gemini key the assistant still works using a rules engine on the same live data.

Honest limits: Open-Meteo values are model estimates on a coarse grid (about 11 to 45 km), not station measurements. The app says so.
Station readings (OpenAQ) are shown separately on the Air Map when a key is configured.

## Run it locally

```bash
npm install
cp .env.example .env.local     # then fill in the keys (see below)
npm run dev                    # http://localhost:3000
```

Checks: `npm run typecheck`, `npm test`, `npm run build`, and `npx playwright install && npm run test:e2e`.

## Get the free keys (about 5 minutes)

1. **Gemini** (for AI answers): open https://aistudio.google.com/apikey, create a key, put it in `GEMINI_API_KEY`.
2. **OpenAQ** (optional, real stations): register at https://explore.openaq.org/register, copy your API key into `OPENAQ_API_KEY`.
3. `CONTACT_EMAIL`: your email. OpenStreetMap services ask apps to identify themselves in the User-Agent.

Never put a key in code or in a variable that starts with `NEXT_PUBLIC_`. All keys are used only in server routes under `src/app/api`.

## Publish for free (Vercel, recommended)

Vercel's free Hobby plan is enough for this app and deploys straight from GitHub.

1. **Create the GitHub repo.** On github.com click New repository, name it `airwise`, make it Public (so judges can see it), do not add a README.
2. **Push the code** from this folder:
   ```bash
   git init
   git add .
   git commit -m "AirWise: first version"
   git branch -M main
   git remote add origin https://github.com/<your-username>/airwise.git
   git push -u origin main
   ```
   `.env.local` is in `.gitignore`, so your keys are not uploaded. Check this before pushing.
3. **Import into Vercel.** Sign in at vercel.com with GitHub, click Add New, Project, pick the `airwise` repo, keep the defaults (Next.js is detected), but before you click Deploy open Environment Variables and add `GEMINI_API_KEY`, `GEMINI_MODEL` (optional), `OPENAQ_API_KEY` (optional) and `CONTACT_EMAIL`.
4. Click **Deploy**. In about two minutes you get a link like `https://airwise.vercel.app`. Every later `git push` redeploys automatically.
5. **If you add or change a variable later**, redeploy (Deployments, three dots, Redeploy). Variables are read at build and run time.

Vercel Hobby is for personal, non-commercial use, which fits a challenge entry. If you want a Google Cloud deployment instead, see below.

### Optional: Google Cloud Run (also has a free tier, needs a billing account)

```bash
gcloud auth login
gcloud config set project <your-project-id>
gcloud run deploy airwise --source . --region asia-south1 --allow-unauthenticated \
  --set-env-vars GEMINI_MODEL=gemini-2.5-flash,CONTACT_EMAIL=you@example.com
# keep the secret keys in Secret Manager, then:
gcloud run services update airwise --region asia-south1 --set-secrets GEMINI_API_KEY=gemini-key:latest,OPENAQ_API_KEY=openaq-key:latest
```
The included `Dockerfile` uses Next.js standalone output.

## After you deploy: checklist

- [ ] Open `https://<your-site>/api/air?lat=17.385&lon=78.4867` and confirm you get JSON with `now.us_aqi`.
- [ ] Home page shows a live AQI and a "Live" tag. Change the city and check the number changes.
- [ ] Ask AirWise answers a question, and the reply says "Explained by Gemini" (or "Rule-based" if no key).
- [ ] Air Map shows real stations if you added the OpenAQ key.
- [ ] Add screenshots to this README and fill in `docs/PROMPT_JOURNAL.md` with your own notes.
- [ ] Keep the attribution lines (Open-Meteo CC BY 4.0, OpenStreetMap, OpenAQ) visible in the app and README.

## Fair use of free services

- Open-Meteo is free for non-commercial use. Responses are cached for 15 minutes on the server, so traffic stays low.
- Nominatim and Photon are public community services: one request per second, identify your app, and do not hammer them. The app debounces typing and caches results.
- Gemini free tier has rate limits. The route is limited per visitor, and the app falls back to the rules engine if the call fails.

## Project layout

```
src/app            pages and API routes (App Router)
src/components     UI building blocks (Gauge, TrendCard, ProfileWizard, OutingPlanner, MapView)
src/lib            data access, validation, rules engines (pure functions with unit tests)
public/backgrounds morning, afternoon, evening and night images
docs               architecture, API, testing and prompt journal
```

## Not built yet (ideas)

Hindi, Marathi and Telugu; accounts and cloud sync (profiles live in the browser for privacy); alerts and notifications;
Clean-Air window timeline and What-if simulator pages; direct CPCB data.gov.in integration (OpenAQ already carries CPCB stations).

## Attribution

Air quality and weather: Open-Meteo.com (CC BY 4.0), contains modified Copernicus Atmosphere Monitoring Service information.
Map and place data: © OpenStreetMap contributors. Station data: OpenAQ.

AirWise gives general guidance and is not medical advice.
