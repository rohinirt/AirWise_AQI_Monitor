'use client';
import { useState } from 'react';
import { AirGate } from '@/components/AirGate';
import { Icon } from '@/components/Icon';
import { buildIndoor, BUDGET, DEFAULT_HOME, ROOMS, type HomeSettings } from '@/lib/rules/indoor';
import { today } from '@/lib/profile';
import { useLocalState } from '@/lib/useLocalState';
import type { AirPayload } from '@/lib/types';

const GN = { high: 'High priority', med: 'Medium priority', low: 'Routine' } as const;
const COLOR = { high: '#d9534f', med: '#e8a23a', low: '#6f9bc9' } as const;

function Group<K extends keyof HomeSettings>({ label, field, options, s, set }: { label: string; field: K; options: readonly string[]; s: HomeSettings; set: (v: HomeSettings) => void }) {
  return (<div className="g"><label>{label}</label><div className="prof">{options.map((o) => <button key={o} className="ipill" aria-pressed={String(s[field]) === o} onClick={() => set({ ...s, [field]: o } as HomeSettings)}>{o}</button>)}</div></div>);
}

function HomeAir({ air }: { air: AirPayload }) {
  const [s, setS] = useLocalState<HomeSettings>('aw_home', DEFAULT_HOME);
  const [td, setTd] = useLocalState<Record<string, boolean>>(`aw_td_${today()}`, {});
  const [chk, setChk] = useLocalState<Record<string, boolean>>('aw_chk', {});
  const [room, setRoom] = useState('Bedroom');
  const { recs, score } = buildIndoor(s, air.now.us_aqi, air.hourly);
  const rooms = Object.keys(ROOMS), items = ROOMS[room], allDone = items.every((x) => chk[room + x]);
  const roomDone = (r: string) => ROOMS[r].filter((x) => chk[r + x]).length;
  const toggleFlag = (k: 'exhaust' | 'purifier' | 'road' | 'incense') => <button key={k} className="ipill" aria-pressed={s[k]} onClick={() => setS({ ...s, [k]: !s[k] })}>{{ exhaust: 'Kitchen exhaust', purifier: 'Air purifier', road: 'Road-facing windows', incense: 'Incense or coils' }[k]}</button>;
  return (
    <>
      <section className="card" aria-labelledby="hq">
        <h2 id="hq">About your home <span className="note" style={{ margin: '0 0 0 8px', fontWeight: 500 }}>Tap to update your plan</span></h2>
        <div className="hf">
          <Group label="Room size" field="size" options={['Small', 'Medium', 'Large']} s={s} set={setS} />
          <Group label="People" field="people" options={['1–2', '3–4', '5+']} s={s} set={setS} />
          <Group label="Cooking fuel" field="fuel" options={['LPG', 'Induction', 'Wood']} s={s} set={setS} />
          <Group label="Ventilation" field="ventilation" options={['Limited', 'Good']} s={s} set={setS} />
          <div className="g"><label>Also true</label><div className="prof">{(['exhaust', 'purifier', 'road', 'incense'] as const).map(toggleFlag)}</div></div>
          <Group label="Monthly budget" field="budget" options={Object.keys(BUDGET)} s={s} set={setS} />
        </div>
      </section>
      <div className="grid" style={{ marginTop: 16 }}>
        <section className="card c8" aria-labelledby="hr">
          <h2 id="hr">Your to-do list, most important first <span className="note" style={{ margin: '0 0 0 8px', fontWeight: 500 }}>{recs.filter((r) => td[r.id]).length} of {recs.length} done</span></h2>
          <p className="note" style={{ margin: '-6px 0 4px' }}>Hover or tap a task to see why it matters and its impact. Tap the circle when it is done.</p>
          {(['high', 'med', 'low'] as const).map((p) => {
            const it = recs.filter((r) => r.priority === p);
            return it.length ? (<div key={p}><div className="tgrp">{GN[p]}</div>
              <ul className="todos">{it.map((r) => (
                <li key={r.id} className={`todo ${td[r.id] ? 'done' : ''}`} tabIndex={0} style={{ '--pc': COLOR[p] }} aria-describedby={`tp-${r.id}`}>
                  <span className="tt">{r.title}</span><span className="ti"><Icon name="info" size={18} /></span>
                  <button className="tick" aria-pressed={!!td[r.id]} aria-label={`Mark done: ${r.title}`} onClick={() => setTd((d) => ({ ...d, [r.id]: !d[r.id] }))}>{td[r.id] && <Icon name="check" size={14} />}</button>
                  <span className="tipbox" role="tooltip" id={`tp-${r.id}`}><b>Why</b>{r.why}<b>Impact</b>{r.impact}</span>
                </li>))}</ul></div>) : null;
          })}
        </section>
        <section className="card c4">
          <h2>Household readiness</h2>
          <div className="score"><div className="ring" style={{ '--p': score }}><span>{score}</span></div><div className="note" style={{ margin: 0 }}>A simple score from your answers, not a measurement. Outdoor US AQI now: {air.now.us_aqi}.</div></div>
          <div className="myth"><b>Within {s.budget}:</b> {BUDGET[s.budget]}</div>
          <div className="myth" style={{ background: 'var(--mint)' }}><b>Myth check:</b> ordinary houseplants do not meaningfully clean indoor air. Ventilation, source control and filtration work far better.</div>
        </section>
      </div>
      <section className="card" style={{ marginTop: 16 }} aria-labelledby="hrc">
        <div className="trh"><h2 id="hrc" style={{ margin: 0 }}>Room checklist <span className="note" style={{ margin: '0 0 0 6px' }}>{rooms.reduce((a, r) => a + roomDone(r), 0)} of {rooms.reduce((a, r) => a + ROOMS[r].length, 0)} done</span></h2>
          <div className="prof">{rooms.map((r) => <button key={r} className="pl" aria-pressed={room === r} onClick={() => setRoom(r)}>{r} {roomDone(r)}/{ROOMS[r].length}</button>)}</div></div>
        <div className="rmbar"><button className="btn" onClick={() => setChk((c) => ({ ...c, ...Object.fromEntries(items.map((x) => [room + x, !allDone])) }))}>{allDone ? 'Clear all' : 'Mark all done'} · {room}</button></div>
        <ul className="rl">{items.map((x) => (<li key={x} className={chk[room + x] ? 'on' : ''}><input type="checkbox" checked={!!chk[room + x]} onChange={() => setChk((c) => ({ ...c, [room + x]: !c[room + x] }))} aria-label={x} /><span>{x}</span></li>))}</ul>
      </section>
    </>
  );
}
export default function HomeAirPage() { return <AirGate>{(air) => <HomeAir air={air} />}</AirGate>; }
