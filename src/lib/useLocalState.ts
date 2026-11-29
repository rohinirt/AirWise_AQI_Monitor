'use client';
import { useCallback, useEffect, useState } from 'react';
import { load, save } from './profile';

/** useState that persists to localStorage. Reads after mount so server and client markup match. */
export function useLocalState<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void, boolean] {
  const [val, setVal] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => { setVal(load<T>(key, initial)); setReady(true); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = useCallback((v: T | ((p: T) => T)) => {
    setVal((prev) => { const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v; save(key, next); return next; });
  }, [key]);
  return [val, set, ready];
}
