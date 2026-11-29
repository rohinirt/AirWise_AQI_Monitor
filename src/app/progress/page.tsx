'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AirGate } from '@/components/AirGate';
import { Icon } from '@/components/Icon';
import { fmtHour, round1 } from '@/lib/aqi';
import { load, today } from '@/lib/profile';
import { ALTERNATIVES, savings, VEHICLES, type AltName, type VehicleName } from '@/lib/rules/impact';
import { ROOMS } from '@/lib/rules/indoor';
import { PERIODS, periodOf } from '@/lib/rules/plan';
import type { AirPayload } from '@/lib/types';
import { useLocalState } from '@/lib/useLocalState';
import { usePlan } from '@/lib/usePlan';

const CHOICES = [
  { id: 'ex', t: 'Moved exercise indoors on a high-AQI day', icon: 'activity', g: 'self', d: 'Keeps heavy breathing away from polluted air.' },
  { id: 'mask', t: 'Wore a well-fitted N95/FFP2 in heavy traffic', icon: 'shield', g: 'self', d: 'A snug fit filters most fine particles.' },
  { id: 'win', t: 'Kept windows closed in the worst hours', icon: 'door', g: 'self', d: 'Stops outdoor particles drifting in.' },
  { id: 'cook', t: 'Used the exhaust or opened a window while cooking', icon: 'flame', g: 'self', d: 'Cooking smoke is a major indoor source.' },
  { id: 'pt', t: 'Took public transport or shared a ride', icon: 'train', g: 'air', d: 'Fewer vehicles on the road means less exhaust.' },
  { id: 'trip', t: 'Combined errands into one trip', icon: 'compass', g: 'air', d: 'One planned loop beats several cold starts.' },
  { id: 'burn', t: 'Did not burn waste or leaves', icon: 'leaf', g: 'air', d: 'Open burning adds smoke to the neighbourhood.' },
  { id: 'idle', t: 'Switched the engine off while waiting', icon: 'car', g: 'air', d: 'Idling burns fuel and makes exhaust for nothing.' },
  { id: 'puc', t: 'Got my vehicle emission-checked', icon: 'check', g: 'air', d: 'Well-maintained engines pollute less.' },
] as const;
interface Trip { t: number; km: number; veh: VehicleName; alt: AltName }
const dayKey = (i: number) => new Date(Date.now() - i * 864e5).toDateString();
const PRI = { high: 'High priority', med: 'Medium priority', low: 'Routine' } as const;

function Progress({ air }: { air: AirPayload }) {
  const { needed, done, toggle } = usePlan(air);
  const [tab, setTab] = useState<'protect' | 'air'>('protect');
  const [ch, setCh] = useLocalState<{ d: string; id: string }[]>('aw_ch', []);
  const [log, setLog] = useLocalState<Trip[]>('aw_log', []);
  const [veh, setVeh] = useState<VehicleName>('Petrol scooter'), [alt, setAlt] = useState<AltName>('Metro'), [km, setKm] = useState(8);
  const hist = load<Record<string, { need: number; done: number }>>('aw_hist', {});
  const chk = load<Record<string, boolean>>('aw_chk', {});
  const price = 105;

  const days = [6, 5, 4, 3, 2, 1, 0];
  const dn = needed.filter((x) => done[x.id]).length;
  const hrs = air.hourly.filter((x): x is number => x != null), above = hrs.filter((x) => x > 100).length, avg = hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : 0;
  const set = new Set(ch.map((x) => x.d)), has = (i: number) => set.has(dayKey(i));
  let streak = 0, i0 = has(0) ? 0 : 1; while (has(i0) && streak < 400) { streak++; i0++; }
  const wk = new Set(days.map(dayKey)), wkc = ch.filter((x) => wk.has(x.d)).length;
  const allRoom = Object.entries(ROOMS).flatMap(([r, a]) => a.map((x) => r + x)), cd = allRoom.filter((k) => chk[k]).length;
  const on = (id: string) => ch.some((x) => x.d === dayKey(0) && x.id === id);
  const flip = (id: string) => setCh((c) => (c.some((x) => x.d === today() && x.id === id) ? c.filter((x) => !(x.d === today() && x.id === id)) : [...c, { d: today(), id }]));
  const sum = (since: number) => log.filter((x) => Date.now() - x.t < since * 864e5).reduce((s, x) => { const r = savings(x.km, x.veh, x.alt, price); return { f: s.f + r.fuelL, c: s.c + r.co2Kg, k: s.k + r.km, m: s.m + r.cost }; }, { f: 0, c: 0, k: 0, m: 0 });
  const W = sum(7), M = sum(30);
  const badges = [['First step', 'spark', ch.length > 0], ['3-day streak', 'bars', streak >= 3], ['Trip saver', 'train', log.length > 0], ['Home helper', 'door', allRoom.length > 0 && cd / allRoom.length >= 0.5]] as const;
  const choice = (c: (typeof CHOICES)[number]) => (
    <button key={c.id} className={`choice ${on(c.id) ? 'on' : ''}`} aria-pressed={on(c.id)} onClick={() => flip(c.id)}>
      <span className="ci"><Icon name={c.icon} size={18} /></span><span><b>{c.t}</b><small>{c.d}</small></span><span className="ck">{on(c.id) && <Icon name="check" size={18} />}</span>
    </button>
  );

  return (
    <>
      <section className="card stk" aria-labelledby="hk">
        <div><h2 id="hk" style={{ margin: '0 0 4px' }}>Your choices add up</h2><div className="note" style={{ margin: 0 }}>{streak ? `${streak}-day streak` : 'No streak yet'} · {wkc} choice{wkc === 1 ? '' : 's'} this week. Every clean-air choice counts, big or small.</div></div>
        <div className="prof" style={{ marginLeft: 'auto' }}>{badges.map(([n, i, ok]) => <span key={n} className={`bdg ${ok ? 'on' : ''}`}><Icon name={i} size={16} />{n}</span>)}</div>
      </section>
      <div style={{ height: 14 }} />
      <div className="seg" role="group" aria-label="Progress view">
        <button aria-pressed={tab === 'protect'} onClick={() => setTab('protect')}><Icon name="shield" size={16} /> Protect myself</button>
        <button aria-pressed={tab === 'air'} onClick={() => setTab('air')}><Icon name="leaf" size={16} /> Help the air</button>
      </div>

      {tab === 'protect' ? (<>
        <div className="grid">
          <section className="card c8" aria-labelledby="ha"><h2 id="ha">Today’s needed actions</h2>
            {needed.length ? (<>
              <div className="score" style={{ marginBottom: 6 }}><div className="ring" style={{ '--p': Math.round((dn / needed.length) * 100) }}><span>{dn}/{needed.length}</span></div>
                <div className="note" style={{ margin: 0 }}>These come from your Daily Plan, and only actions that matter at today’s air quality (US AQI {air.now.us_aqi}) are counted. <Link href="/daily-plan">Open Daily Plan</Link></div></div>
              {PERIODS.map((P, pi) => { const it = needed.filter((x) => periodOf(x.hour) === pi); return it.length ? (<div key={P.name}><div className="tgrp">{P.name}</div>
                {it.map((x) => (<label key={x.id} className={`arow ${done[x.id] ? 'ok' : ''}`}><input className="chk" type="checkbox" checked={!!done[x.id]} onChange={() => toggle(x.id)} /><span className="at">{x.title}</span><span className="am">{fmtHour(x.hour)}</span><span className={`pri ${x.priority}`}>{PRI[x.priority]}</span></label>))}</div>) : null; })}
            </>) : (<div className="score"><div className="ring" style={{ '--p': 100 }}><span><Icon name="check" size={26} /></span></div><div>No extra actions are needed today. Air quality is in a good range, so routine tips are optional. <Link href="/daily-plan">See the Daily Plan</Link></div></div>)}
          </section>
          <section className="card c4"><h2>Exposure indicators</h2>
            <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr' }}><div className="kpi"><b>{above} of {hrs.length}</b><span>Hours above US AQI 100</span></div><div className="kpi"><b>{avg}</b><span>Average US AQI today</span></div></div>
            <p className="note">From modelled outdoor data for your location. These describe conditions, not your measured exposure.</p></section>
          <section className="card c7" aria-labelledby="hd"><h2 id="hd">Needed actions, last 7 days</h2>
            <div className="dbars" role="img" aria-label="Needed and completed actions for the last 7 days">{days.map((i) => { const h = hist[dayKey(i)]; const mx = Math.max(1, ...days.map((j) => hist[dayKey(j)]?.need ?? 0)); return (
              <div className="d" key={i}>{h ? (<><span>{h.done}/{h.need}</span><span className="pr"><i style={{ height: Math.max(3, (h.need / mx) * 70), background: 'var(--line)' }} /><i style={{ height: Math.max(3, (h.done / mx) * 70), background: 'var(--g2)' }} /></span></>) : <><span>–</span><span className="pr"><i style={{ height: 3, background: 'var(--line)' }} /></span></>}<span>{new Date(Date.now() - i * 864e5).toLocaleDateString('en-IN', { weekday: 'short' })}</span></div>); })}</div>
            <p className="note">Grey is needed, green is done. Days you did not open the app show a dash.</p></section>
          <section className="card c5" aria-labelledby="hrm"><h2 id="hrm">Home checklist</h2>
            {Object.keys(ROOMS).map((r) => { const a = ROOMS[r].filter((x) => chk[r + x]).length, n = ROOMS[r].length; return (<div className="rp" key={r}><span>{r}</span><div className="bar"><i style={{ width: `${(a / n) * 100}%`, background: 'var(--g2)' }} /></div><span>{a}/{n}</span></div>); })}
            <p className="note"><Link href="/home-air">Open Home Air</Link>. These are optional improvements, not daily musts.</p></section>
        </div>
        <h3 className="sec">Healthy choices you made today</h3>{CHOICES.filter((c) => c.g === 'self').map(choice)}
      </>) : (<>
        <div className="grid">
          <section className="card c5" aria-labelledby="hl2"><h2 id="hl2">Log a trip you replaced</h2>
            <div className="q"><label>What you would have used</label><div className="prof">{(Object.keys(VEHICLES) as VehicleName[]).map((v) => <button key={v} className="pl" aria-pressed={veh === v} onClick={() => setVeh(v)}>{v}</button>)}</div></div>
            <div className="q"><label>What you did instead</label><div className="prof">{(Object.keys(ALTERNATIVES) as AltName[]).map((v) => <button key={v} className="pl" aria-pressed={alt === v} onClick={() => setAlt(v)}>{v}</button>)}</div></div>
            <div className="q"><label htmlFor="im-km">Distance replaced (km, total)</label><input id="im-km" className="ctl" type="number" min={1} max={500} value={km} onChange={(e) => setKm(Math.min(500, Math.max(1, +e.target.value || 1)))} /></div>
            <button className="ctl go" style={{ width: '100%' }} onClick={() => setLog((l) => [...l, { t: Date.now(), km, veh, alt }].slice(-500))}>Add to my log</button>
            <div style={{ marginTop: 14 }}>{log.length ? [...log].slice(-5).reverse().map((x) => (
              <div className="logrow" key={x.t}><span>{new Date(x.t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {x.km} km, {x.veh} → {x.alt} · <b>{round1(savings(x.km, x.veh, x.alt, price).co2Kg)} kg</b></span>
                <button onClick={() => setLog((l) => l.filter((y) => y.t !== x.t))} aria-label="Delete this entry"><Icon name="x" size={14} /></button></div>)) : <p className="note">No trips logged yet. Your log stays in this browser.</p>}</div></section>
          <section className="card c7" aria-labelledby="hs2"><h2 id="hs2">Emissions avoided from trips</h2>
            <div className="scroll"><table className="tbl"><thead><tr><th>Period</th><th>Km avoided</th><th>Fuel saved</th><th>Fuel cost</th><th>CO₂ avoided</th></tr></thead><tbody>
              {([['Last 7 days', W], ['Last 30 days', M]] as const).map(([l, x]) => <tr key={l}><td>{l}</td><td>{Math.round(x.k)} km</td><td>{round1(x.f)} L</td><td>₹{Math.round(x.m).toLocaleString('en-IN')}</td><td><b>{round1(x.c)} kg</b></td></tr>)}</tbody></table></div>
            <details className="as"><summary>How these estimates are calculated</summary><ul><li>Each trip counts the distance you replaced, using the factors on the Air Map page (scooter 45 km/L, petrol car 14, diesel car 16; petrol 2.31 and diesel 2.68 kg CO₂ per litre).</li><li>Metro 0.03 and bus 0.05 kg CO₂ per passenger-km. Carpool splits emissions between 3. Combining errands assumes 35% less distance.</li><li>Fuel cost uses ₹{price} per litre and excludes fares, parking and servicing. Estimates only.</li></ul></details></section>
        </div>
        <h3 className="sec">Everyday choices that help the air</h3>
        <p className="note" style={{ margin: '-6px 0 12px' }}>These are not measured in numbers. They are the choices that add up across a neighbourhood.</p>
        {CHOICES.filter((c) => c.g === 'air').map(choice)}
      </>)}
    </>
  );
}
export default function ProgressPage() { return <AirGate>{(air) => <Progress air={air} />}</AirGate>; }
