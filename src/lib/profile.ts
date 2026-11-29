export type Mode = 'Two-wheeler' | 'Metro / bus' | 'Car' | 'Walk or cycle' | 'Work from home';
export type Work = 'Indoors' | 'Outdoors' | 'Mixed' | 'Home';
export type Role = 'Child' | 'Adult' | 'Older adult';
export interface FamilyMember { name: string; role: Role; conditions: string[] }
export interface Profile {
  mode: Mode; leave: number; back: number; work: Work;
  exercise: boolean; exerciseTypes: string[]; exerciseHour: number; family: FamilyMember[];
}
export const DEFAULT_PROFILE: Profile = { mode: 'Two-wheeler', leave: 8, back: 18, work: 'Mixed', exercise: false, exerciseTypes: ['Walking'], exerciseHour: 6, family: [] };

/** Safe localStorage helpers (never throw: private mode and SSR both fail silently). */
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window === 'undefined' ? null : window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function save(key: string, value: unknown): void {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}
export function remove(key: string): void {
  try { window.localStorage.removeItem(key); } catch { /* ignore */ }
}
export const today = () => new Date().toDateString();
