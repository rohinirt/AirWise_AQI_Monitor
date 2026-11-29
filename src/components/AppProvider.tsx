'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { load, save } from '@/lib/profile';
import type { AirPayload } from '@/lib/types';

export interface Loc { name: string; region: string; lat: number; lon: number; gps?: boolean }
const DEFAULT_LOC: Loc = { name: 'Hyderabad', region: 'Telangana, India', lat: 17.385, lon: 78.4867 };

interface Ctx { loc: Loc; setLoc: (l: Loc) => void; air: AirPayload | null; loading: boolean; error: string | null; refresh: () => void }
const AppCtx = createContext<Ctx | null>(null);
export const useApp = (): Ctx => {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be used inside <AppProvider>');
  return c;
};

/** Scene follows the local time of day: morning 5-11, afternoon 11-16, evening 16-20, night 20-5. */
export function sceneFor(hour: number): 'morning' | 'afternoon' | 'evening' | 'night' {
  return hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 16 ? 'afternoon' : hour >= 16 && hour < 20 ? 'evening' : 'night';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [loc, setLocState] = useState<Loc>(DEFAULT_LOC);
  const [air, setAir] = useState<AirPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => { setLocState(load<Loc>('aw_loc', DEFAULT_LOC)); }, []);
  const setLoc = useCallback((l: Loc) => { setLocState(l); save('aw_loc', l); }, []);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    const ctl = new AbortController();
    setLoading(true);
    fetch(`/api/air?lat=${loc.lat}&lon=${loc.lon}`, { signal: ctl.signal })
      .then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? 'Could not load air quality'); return j as AirPayload; })
      .then((d) => { setAir(d); setError(null); })
      .catch((e: unknown) => { if ((e as Error).name !== 'AbortError') setError((e as Error).message); })
      .finally(() => setLoading(false));
    return () => ctl.abort();
  }, [loc.lat, loc.lon, tick]);

  useEffect(() => { const id = setInterval(() => setTick((t) => t + 1), 15 * 60_000); return () => clearInterval(id); }, []);

  useEffect(() => {
    const apply = () => {
      const s = sceneFor(new Date().getHours());
      document.documentElement.dataset.scene = s;
      document.documentElement.dataset.theme = s === 'night' ? 'dark' : 'light';
    };
    apply();
    const id = setInterval(apply, 5 * 60_000);
    return () => clearInterval(id);
  }, []);

  const value = useMemo(() => ({ loc, setLoc, air, loading, error, refresh }), [loc, setLoc, air, loading, error, refresh]);
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
