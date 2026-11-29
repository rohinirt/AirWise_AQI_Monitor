# Prompt journal

Fill this in with your own words before you submit. A starting outline:

## AI tools used and why
- Claude: product design, UI prototype, code generation, test writing. Chosen for long-context work across many files.
- Google Gemini API: the in-app assistant (explanations of live data). Chosen because it is free to start and fits the challenge.

## How the prompts evolved
1. Product brief and architecture plan first, code only after approval.
2. Built a clickable prototype page by page, reviewing each screen.
3. Moved to a real Next.js app: live data, validation, caching, tests.

## What the AI generated
Prototype UI, rules engines (plan, indoor, outing, savings), API routes, tests, documentation drafts.

## What I decided and verified myself
- Data sources and what is labelled "model estimate" versus "station reading".
- Safety wording: general guidance, not medical advice. No invented numbers.
- Privacy: profile stored on the device only.
- I tested: (add your manual checks, devices, and any bugs you found and fixed).

## How live data flows
Browser -> `/api/air` -> Open-Meteo (cached 15 min) -> zod validation -> UI. Assistant: browser -> `/api/assistant` -> server fetches the same data -> Gemini -> validated JSON -> UI.
