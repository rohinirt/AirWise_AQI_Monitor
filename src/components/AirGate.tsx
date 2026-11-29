'use client';
import type { ReactNode } from 'react';
import type { AirPayload } from '@/lib/types';
import { useApp } from './AppProvider';

/** Shows loading and error states, and renders children once live data is available. */
export function AirGate({ children }: { children: (air: AirPayload) => ReactNode }) {
  const { air, error, refresh } = useApp();
  if (!air) {
    return (
      <div className="card" role="status" aria-live="polite">
        {error ? (<><p style={{ margin: '0 0 12px' }}>We couldn’t load air quality right now: {error}</p><button className="btn pri2" onClick={refresh}>Try again</button></>) : 'Loading air quality…'}
      </div>
    );
  }
  return <>{children(air)}</>;
}
