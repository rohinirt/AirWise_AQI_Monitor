import { describe, expect, it } from 'vitest';
import { buildStations, median, naqiBand, parseStamp, subIndex, toNum } from './cpcb-core';

const NOW = Date.parse('2026-11-29T02:00:00+05:30');
const row = (station: string, pollutant_id: string, avg: unknown, last_update = '29-11-2026 01:00:00') => ({ station, city: 'Hyderabad', state: 'Telangana', pollutant_id, avg, last_update });

describe('CPCB NAQI', () => {
  it('computes sub-indices on the official band edges', () => {
    expect(subIndex('pm25', 30)).toBe(50);
    expect(subIndex('pm25', 60)).toBe(100);
    expect(subIndex('pm25', 90)).toBe(200);
    expect(subIndex('pm10', 100)).toBe(100);
    expect(subIndex('pm25', 9999)).toBe(500);
    expect(naqiBand(200)).toBe(2);
    expect(naqiBand(201)).toBe(3);
  });
  it('reads numbers and NA safely', () => {
    expect(toNum('NA')).toBeNull();
    expect(toNum('57')).toBe(57);
    expect(toNum(null)).toBeNull();
  });
  it('parses the feed timestamp as India time', () => {
    expect(parseStamp('29-11-2026 01:00:00')).toBe('2026-11-29T01:00:00+05:30');
    expect(parseStamp('garbage')).toBeNull();
  });
  it('builds one station with the worst pollutant as the index, and needs 3 pollutants incl. PM', () => {
    const s = buildStations([row('A', 'PM2.5', '95'), row('A', 'PM10', '120'), row('A', 'NO2', '30'), row('B', 'SO2', '10'), row('B', 'CO', '0.5'), row('B', 'OZONE', '20')], NOW);
    const a = s.find((x) => x.station === 'A')!, b = s.find((x) => x.station === 'B')!;
    expect(a.aqi).toBe(Math.round(subIndex('pm25', 95)));
    expect(a.primary).toBe('PM2.5');
    expect(a.category).toBe('Poor');
    expect(b.aqi).toBeNull();
  });
  it('drops NA, negative and absurd values and flags old data as stale', () => {
    const s = buildStations([row('C', 'PM2.5', 'NA'), row('C', 'PM10', '-4'), row('C', 'NO2', '9000'), row('D', 'PM2.5', '40', '28-11-2026 09:00:00')], NOW);
    expect(s.find((x) => x.station === 'C')).toBeUndefined();
    expect(s.find((x) => x.station === 'D')!.stale).toBe(true);
  });
  it('takes the median', () => {
    expect(median([])).toBeNull();
    expect(median([10, 30, 20])).toBe(20);
    expect(median([10, 20])).toBe(15);
  });
});
