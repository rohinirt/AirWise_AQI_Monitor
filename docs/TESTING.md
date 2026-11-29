# Testing

| Layer | Tool | Where | What it proves |
|---|---|---|---|
| Unit | Vitest | `src/lib/**/*.test.ts` | AQI bands and gauge maths, PM2.5 conversions, plan personalisation (family tips, unique ids, exercise adapts), indoor ranking, outing verdicts and alternatives, savings maths, place classification, rate limiter |
| End to end | Playwright | `e2e/smoke.spec.ts` | Home gauge and info panel, personalising and ticking the Daily Plan, all pages load. The air API is mocked so the test is deterministic |
| Types | `tsc` | `npm run typecheck` | Strict TypeScript across the project |

Run: `npm test`, `npm run typecheck`, `npx playwright install && npm run test:e2e`.

Manual checks before submitting: change city, use the GPS button (needs HTTPS or localhost), open each page on a phone width, tab through the UI with the keyboard,
and check colour contrast in day and night scenes.
