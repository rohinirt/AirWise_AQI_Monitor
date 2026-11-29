import { describe, expect, it } from 'vitest';
import { bandFor, gaugeFraction, naqiCategory, pm25ToNaqi, pm25ToUsAqi, ratioLevel } from './aqi';

describe('AQI helpers', () => {
  it('finds the right band at the edges', () => {
    expect(bandFor(50).name).toBe('Good');
    expect(bandFor(51).name).toBe('Moderate');
    expect(bandFor(150).short).toBe('Sensitive groups');
    expect(bandFor(999).name).toBe('Hazardous');
  });
  it('maps AQI onto the gauge with equal-width bands', () => {
    expect(gaugeFraction(0)).toBe(0);
    expect(gaugeFraction(500)).toBe(1);
    expect(gaugeFraction(50)).toBeCloseTo(1 / 6, 9);
    expect(gaugeFraction(-20)).toBe(0);
  });
  it('converts PM2.5 to US AQI (2024 breakpoints) and India NAQI', () => {
    expect(pm25ToUsAqi(9.0)).toBe(50);
    expect(pm25ToUsAqi(35.4)).toBe(100);
    expect(pm25ToUsAqi(0)).toBe(0);
    expect(pm25ToNaqi(30)).toBe(50);
    expect(naqiCategory(120)).toBe('Moderate');
  });
  it('rates pollutant-to-guideline ratios', () => {
    expect(ratioLevel(0.5)).toBe(1);
    expect(ratioLevel(2.5)).toBe(3);
    expect(ratioLevel(9)).toBe(5);
  });
});
