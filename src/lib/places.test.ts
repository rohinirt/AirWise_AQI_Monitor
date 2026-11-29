import { describe, expect, it } from 'vitest';
import { classifyPlace } from './places';
import { allow } from './ratelimit';

describe('classifyPlace', () => {
  it('recognises common place types from name and OSM tags', () => {
    expect(classifyPlace('Inorbit Mall')).toBe('mall');
    expect(classifyPlace('KBR National Park')).toBe('park');
    expect(classifyPlace('Delhi Public School')).toBe('school');
    expect(classifyPlace('Apollo Hospital')).toBe('hospital');
    expect(classifyPlace('Something', 'amenity', 'restaurant')).toBe('restaurant');
    expect(classifyPlace('Unknown place')).toBe('other');
  });
});

describe('rate limiter', () => {
  it('allows up to the limit and then blocks', () => {
    const key = `test-${Math.random()}`;
    expect([1, 2, 3].map(() => allow(key, 3, 60_000))).toEqual([true, true, true]);
    expect(allow(key, 3, 60_000)).toBe(false);
  });
});
