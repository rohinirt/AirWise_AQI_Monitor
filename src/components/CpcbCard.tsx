'use client';
import { useEffect, useState } from 'react';
import { median, NAQI_CATEGORIES, NAQI_COLORS, naqiBand, type CpcbStation } from '@/lib/cpcb-core';
import type { AirPayload } from '@/lib/types';
import { useApp } from './AppProvider';

interface Resp { configured: boolean; city: string | null; stations: CpcbStation[]; source: string; error?: string }

const badge = (v: number | null) => {
  if (v == null) return <span className="badge" style={{ background: 'var(--sky)', color: 'var(--ink)' }}>n/a</span>;
  const i = naqiBand(v);
  return <span className="badge" style={{ background: NAQI_COLORS[i], color: i < 4 ? '#10201a' : '#fff' }}>{v}</span>;
};
const time = (s: string | null) => (s ? new Date(s).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'unknown');
const f1 = (x: number | undefined) => (x == null ? '–' : String(Math.round(x * 10) / 10));

/** Real CPCB monitoring-station readings, shown next to the model estimate. */
export function CpcbCard({ air }: { air: AirPayload }) {
  const { loc } = useApp();
  const [r, setR] = useState<Resp | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    setR(null); setErr(null);
    const alt = loc.region.split(',')[0]?.trim();
    const qs = new URLSearchParams({ city: loc.name, lat: String(loc.lat), lon: String(loc.lon) });
    if (alt && alt.toLowerCase() !== loc.name.toLowerCase()) qs.set('alt', alt);
    fetch(`/api/cpcb?${qs}`, { signal: ctl.signal })
      .then(async (x) => { const j = await x.json(); if (!x.ok) throw new Error(j.error ?? 'Could not load CPCB data'); return j as Resp; })
      .then(setR)
      .catch((e: unknown) => { if ((e as Error).name !== 'AbortError') setErr((e as Error).message); });
    return () => ctl.abort();
  }, [loc.name, loc.region, loc.lat, loc.lon]);

  const fresh = (r?.stations ?? []).filter((s) => !s.stale && s.aqi != null);
  const med = median(fresh.map((s) => s.aqi as number));
  const rows = (r?.stations ?? []).slice(0, 12);

  return (
    <section className="card" style={{ marginTop: 16 }} aria-labelledby="cpcb">
      <h2 id="cpcb">Real station readings (CPCB)</h2>
      {!r && !err && <p className="note">Loading CPCB stations…</p>}
      {err && <p className="note">CPCB data is not available right now: {err}</p>}
      {r && !r.configured && <p className="note">Add DATAGOV_API_KEY to your environment variables, then redeploy, to see real CPCB station readings.</p>}
      {r?.configured && !rows.length && <p className="note">No CPCB stations were found for {loc.name}. Try the nearest large city.</p>}
      {rows.length > 0 && (
        <>
          <p style={{ margin: '4px 0 12px' }}>
            {med != null
              ? <>Across {fresh.length} recent station{fresh.length > 1 ? 's' : ''} in {r?.city}, the middle reading is <b>NAQI {med} ({NAQI_CATEGORIES[naqiBand(med)]})</b>.</>
              : <>No station has a recent, complete reading right now.</>}
            {' '}The model estimate for this area says PM2.5 {f1(air.now.pm2_5 ?? undefined)} µg/m³. Stations measure one spot, the model averages a wide grid, so they can differ.
          </p>
          <div className="scroll">
            <table className="tbl">
              <thead><tr><th>Station</th><th>NAQI</th><th>PM2.5</th><th>PM10</th><th>Main</th><th>Updated</th></tr></thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.station}>
                    <td><b>{s.station}</b>{s.distKm != null && <small className="note" style={{ margin: 0 }}> · {s.distKm} km</small>}</td>
                    <td>{badge(s.aqi)} <small className="note" style={{ margin: 0 }}>{s.category ?? 'Not enough pollutants'}</small></td>
                    <td>{f1(s.values.pm25)}</td><td>{f1(s.values.pm10)}</td><td>{s.primary ?? '–'}</td>
                    <td>{time(s.updated)}{s.stale && <span className="note" style={{ margin: 0 }}> · older</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="note">Measured values, not model estimates. Source: Central Pollution Control Board via data.gov.in (Open Government Data, India). NAQI is worked out from the latest hourly readings, so it can differ from CPCB’s official 24-hour bulletin. Live readings can include instrument errors.</p>
    </section>
  );
}
