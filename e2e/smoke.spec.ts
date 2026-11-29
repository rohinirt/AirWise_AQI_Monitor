import { expect, test } from '@playwright/test';

const hourly = Array.from({ length: 24 }, (_, h) => 90 + h);
const fixture = {
  lat: 17.385, lon: 78.487, hourly, nowHour: 12, history: [], source: 'Open-Meteo Air Quality API (Copernicus CAMS model)', kind: 'model', fetchedAt: new Date().toISOString(),
  now: { time: '2026-01-01T12:00', us_aqi: 120, pm2_5: 40, pm10: 80, nitrogen_dioxide: 20, ozone: 50, sulphur_dioxide: 8, carbon_monoxide: 400 },
  weather: { temperature_2m: 26, relative_humidity_2m: 50, wind_speed_10m: 8, wind_direction_10m: 90 },
};

test.beforeEach(async ({ page }) => {
  await page.route('**/api/air*', (r) => r.fulfill({ json: fixture }));
  await page.route('**/api/stations*', (r) => r.fulfill({ json: { configured: false, stations: [] } }));
});

test('home shows the gauge, pollutants and the info panel', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Today');
  await expect(page.getByRole('group', { name: /US AQI 120/ })).toBeVisible();
  await page.getByRole('button', { name: /What do these indicators mean/ }).click();
  await expect(page.getByRole('dialog')).toContainText('PM2.5');
});

test('daily plan can be personalised and ticked off', async ({ page }) => {
  await page.goto('/daily-plan');
  await page.getByRole('button', { name: /Personalise my plan/ }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: /Create my plan/ }).click();
  await expect(page.getByText('Your plan is personalised')).toBeVisible();
  const first = page.getByRole('checkbox').first();
  await first.check();
  await expect(first).toBeChecked();
});

test('every main page loads without a crash', async ({ page }) => {
  for (const path of ['/home-air', '/air-map', '/ask', '/progress']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});
