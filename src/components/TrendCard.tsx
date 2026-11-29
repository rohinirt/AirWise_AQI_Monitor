'use client';
import { useState } from 'react';
import { BANDS, bandFor, fmtHour } from '@/lib/aqi';
import { cleanest } from '@/lib/rules/plan';
import type { AirPayload } from '@/lib/types';

type Range = '24h' | '7d' | '30d';

/** Bar chart of the day (hourly, forecast bars faded) or of recent daily averages. Every bar has a tooltip. */
export function TrendCard({ air }: { air: AirPayload }) {
  const [range, setRange] = useState<Range>('24h');
  const wk = air.history.length >= 6, mo = air.history.length >= 20;
  const fin = air.hourly.filter((x): x is number => x != null);
  const todayAvg = fin.length ? Math.round(fin.reduce((a, b) => a + b, 0) / fin.length) : 0;
  const today = new Date().toISOString().slice(0, 10);

  let vals: (number | null)[], labels: string[], tips: [string, string][], nowIdx: number, fcAfter: number | null = null;
  if (range === '24h') {
    vals = air.hourly; nowIdx = air.nowHour; fcAfter = air.nowHour;
    labels = vals.map((_, h) => (h % 3 === 0 ? `${h}:00` : ''));
    tips = vals.map((v, h) => [fmtHour(h), v == null ? 'No data' : `US AQI ${v} · ${bandFor(v).name}${h > air.nowHour ? ' (forecast)' : ''}`]);
  } else {
    const h = air.history.slice(range === '7d' ? -6 : -29);
    const dates = [...h.map((x) => x.d), today];
    vals = [...h.map((x) => x.avg), todayAvg]; nowIdx = vals.length - 1;
    labels = dates.map((d, i) => (range === '7d' ? new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short' }) : i % 5 === 0 || i === dates.length - 1 ? d.slice(8) : ''));
    tips = dates.map((d, i) => [new Date(`${d}T12:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + (i === dates.length - 1 ? ' (today)' : ''), `Average US AQI ${vals[i]} · ${bandFor(vals[i] ?? 0).name}`]);
  }
  const W = 900, H = 140, L = 30, B = 22, n = vals.length;
  const max = Math.max(100, ...vals.filter((x): x is number => x != null)) * 1.1;
  const slot = (W - L - 6) / n, bw = Math.max(4, slot * 0.66), y = (v: number) => H - B - (v / max) * (H - B - 8);
  const best = range === '24h' ? cleanest(air.hourly, air.nowHour, 23) : null;
  const f = vals.filter((x): x is number => x != null);

  return (
    <section className="card c8" aria-labelledby="ht">
      <div className="trh">
        <h2 id="ht" style={{ margin: 0 }}>Air quality trend</h2>
        <div className="prof">
          <button className="pl" aria-pressed={range === '24h'} onClick={() => setRange('24h')}>Today</button>
          <button className="pl" aria-pressed={range === '7d'} disabled={!wk} onClick={() => setRange('7d')} title={wk ? undefined : 'Needs historical data'}>Last week</button>
          <button className="pl" aria-pressed={range === '30d'} disabled={!mo} onClick={() => setRange('30d')} title={mo ? undefined : 'Needs historical data'}>Last month</button>
        </div>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${range === '24h' ? 'Hourly' : 'Daily average'} US AQI bar chart. Hover a bar for details.`}>
        {[0, 50, 100, 150, 200, 300].filter((x) => x < max).map((x) => (
          <g key={x}><line x1={L} x2={W - 6} y1={y(x)} y2={y(x)} stroke="var(--line)" /><text x={L - 6} y={y(x) + 4} textAnchor="end">{x}</text></g>
        ))}
        {vals.map((v, i) => v == null ? null : (
          <rect key={i} data-tip={tips[i].join('|')} x={L + i * slot + (slot - bw) / 2} y={y(v)} width={bw} height={H - B - y(v)} rx={Math.min(4, bw / 2)} fill={bandFor(v).color} opacity={fcAfter !== null && i > fcAfter ? 0.5 : 1} stroke={nowIdx === i ? 'var(--ink)' : undefined} strokeWidth={nowIdx === i ? 1.5 : undefined} />
        ))}
        {labels.map((s, i) => s ? <text key={i} x={L + i * slot + slot / 2} y={H - 6} textAnchor="middle">{s}</text> : null)}
      </svg>
      <div className="lg">
        {BANDS.map((b) => <span key={b.name}><i style={{ background: b.color }} />{b.short} <small>{b.range}</small></span>)}
        {range === '24h' && <span><i className="fcst" />Faded = forecast</span>}
      </div>
      {best && <p className="window"><b>Relatively cleaner hour ahead:</b> around {fmtHour(best.h)} (US AQI ≈ {best.v}). Better than the rest of today, not necessarily safe.</p>}
      {!best && range !== '24h' && f.length > 0 && <p className="window"><b>{range === '7d' ? 'Past week' : 'Past month'}:</b> average US AQI {Math.round(f.reduce((a, b) => a + b, 0) / f.length)}, best day {Math.min(...f)}, worst day {Math.max(...f)}.</p>}
    </section>
  );
}
