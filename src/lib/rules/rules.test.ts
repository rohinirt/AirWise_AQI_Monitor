import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, type Profile } from '../profile';
import { buildIndoor, DEFAULT_HOME } from './indoor';
import { savings } from './impact';
import { buildPlan } from './plan';
import { evaluateTrip } from './trip';

const hourly = Array.from({ length: 24 }, (_, h) => Math.round(140 + 50 * Math.cos(((h - 8) / 24) * 2 * Math.PI)));
const profile: Profile = {
  ...DEFAULT_PROFILE, exercise: true, exerciseTypes: ['Running', 'Yoga or gym'],
  family: [{ name: 'Aarav', role: 'Child', conditions: ['Asthma'] }, { name: 'Asha', role: 'Older adult', conditions: ['Heart condition'] }],
};

describe('daily plan', () => {
  it('adds personalised family tips only when a profile exists', () => {
    expect(buildPlan(120, hourly, null).some((x) => x.who)).toBe(false);
    expect(buildPlan(120, hourly, profile).filter((x) => x.who).length).toBeGreaterThanOrEqual(6);
  });
  it('keeps item ids unique so completion ticks never collide', () => {
    const ids = buildPlan(120, hourly, profile).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('moves hard exercise indoors on a bad-air day', () => {
    const ex = buildPlan(180, hourly, profile).find((x) => x.cat === 'Exercise');
    expect(ex?.priority).toBe('high');
  });
});

describe('indoor coach', () => {
  it('puts wood cooking first and lowers the readiness score', () => {
    const r = buildIndoor({ ...DEFAULT_HOME, fuel: 'Wood' }, 160, hourly);
    expect(r.recs[0].priority).toBe('high');
    expect(r.score).toBeLessThan(100);
  });
});

describe('outing check', () => {
  it('flags a bad hour and suggests a better time and place', () => {
    const r = evaluateTrip({ type: 'park', hourly, hour: 8, nowHour: 6, sensitive: false, alternatives: [{ name: 'Lake', aqi: 100, distKm: 5 }] });
    expect(r.status).toBe('avoid');
    expect(r.altTime?.aqi).toBeLessThan(r.aqi as number);
    expect(r.altPlace?.name).toBe('Lake');
  });
  it('passes a clean hour with no alternatives needed', () => {
    const r = evaluateTrip({ type: 'mall', hourly: hourly.map(() => 60), hour: 12, nowHour: 8, sensitive: false });
    expect(r.status).toBe('ok');
    expect(r.altTime).toBeNull();
  });
  it('tightens limits for sensitive households', () => {
    expect(evaluateTrip({ type: 'mall', hourly, hour: 12, nowHour: 8, sensitive: true }).limit).toBe(125);
  });
  it('reports missing data instead of guessing', () => {
    expect(evaluateTrip({ type: 'mall', hourly: Array(24).fill(null), hour: 12, nowHour: 8, sensitive: false }).status).toBe('none');
  });
});

describe('savings', () => {
  it('splits carpool distance and never goes negative', () => {
    const s = savings(10, 'Petrol car', 'Carpool (3 people)', 100);
    expect(s.km).toBeCloseTo(6.667, 2);
    expect(s.co2Kg).toBeGreaterThan(0);
    expect(savings(10, 'Petrol scooter', 'Cycle or walk', 100).co2Kg).toBeGreaterThan(0);
  });
});
