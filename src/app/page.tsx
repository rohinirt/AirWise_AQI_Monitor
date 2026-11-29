'use client';
import { AirGate } from '@/components/AirGate';
import { useApp } from '@/components/AppProvider';
import { Gauge } from '@/components/Gauge';
import { Icon } from '@/components/Icon';
import { TrendCard } from '@/components/TrendCard';
import { bandFor, dirName, naqiCategory, pm25ToNaqi, ratioColor, round1, WHO_24H } from '@/lib/aqi';
import type { AirPayload, PollutantKey } from '@/lib/types';
import { useState } from 'react';

const INFO: [string, string][] = [
  ['AQI (US EPA scale)', 'One number from 0 to 500 that sums up the worst pollutant right now. Higher is worse. Above 100, sensitive people should cut back on outdoor effort. Above 150, everyone should.'],
  ['PM2.5', 'Tiny particles under 2.5 µm from traffic, burning and industry. They reach deep into the lungs and blood, and are the biggest health concern.'],
  ['PM10', 'Coarser dust from roads and construction. It irritates the eyes, nose and throat and can worsen asthma.'],
  ['NO₂', 'A gas from engines, power plants and gas stoves. It irritates the airways and can worsen asthma.'],
  ['O₃ (ozone)', 'Ground-level ozone forms when sunlight reacts with vehicle and industry fumes. It peaks on sunny afternoons and can cause cough and chest tightness.'],
  ['SO₂', 'A gas from burning coal and oil. It can trigger wheezing in people with asthma.'],
  ['CO', 'A gas from incomplete burning of fuel. It is rarely high outdoors, but in closed spaces it is dangerous because it reduces oxygen delivery.'],
];

function actions(v: number) {
  const hi = v > 150, mid = v > 100;
  return [
    { icon: 'walk', tag: 'Outdoor activity', title: hi ? 'Move exercise indoors' : mid ? 'Keep outdoor effort light' : 'Outdoor activity is fine', why: hi ? 'Deeper breathing during effort draws in more fine particles.' : mid ? 'Easy walks beat running or cycling right now.' : 'Levels are low enough for normal routines.', pri: hi ? 'high' : mid ? 'med' : 'low' },
    { icon: 'train', tag: 'Commute', title: hi ? 'Prefer metro or bus to a two-wheeler' : 'Combine errands into one trip', why: hi ? 'Open traffic puts you close to exhaust at peak hours.' : 'Fewer trips cut both exposure and fuel use.', pri: hi ? 'high' : 'low' },
    { icon: 'door', tag: 'Indoor protection', title: mid ? 'Close windows in the worst hours' : 'Ventilate while air is cleaner', why: mid ? 'Opening up in bad air raises indoor particle levels.' : 'Fresh air dilutes cooking fumes and indoor pollutants.', pri: mid ? 'med' : 'low' },
    { icon: 'users', tag: 'Family', title: mid ? 'Limit outdoor play for children and older adults' : 'Normal outdoor play is fine', why: 'Children and older adults are more sensitive to fine particles.', pri: mid ? 'high' : 'low' },
  ] as const;
}
const PRI = { high: 'High priority', med: 'Medium priority', low: 'Routine' } as const;

function Hero({ air }: { air: AirPayload }) {
  const { loc } = useApp();
  const [info, setInfo] = useState(false);
  const v = air.now.us_aqi, b = bandFor(v);
  const rows = (Object.keys(WHO_24H) as PollutantKey[]).map((k) => ({ k, val: air.now[k], ...WHO_24H[k] })).filter((x) => x.val != null).map((x) => ({ ...x, r: (x.val as number) / x.limit }));
  const top = [...rows].sort((a, c) => c.r - a.r)[0];
  const naqi = air.now.pm2_5 != null ? pm25ToNaqi(air.now.pm2_5) : null;
  return (
    <section className="card hero" aria-labelledby="hh">
      <button className="infob" onClick={() => setInfo(true)} aria-label="What do these indicators mean?" title="What do these indicators mean?"><Icon name="info" /></button>
      <div className="hg2">
        <div className="gw"><Gauge value={v} /></div>
        <div className="hd">
          <div className="loc" id="hh"><Icon name="pin" size={20} /><span>{loc.name}</span>{loc.gps && <span className="gpsb2"><Icon name="locate" size={12} /> GPS</span>}</div>
          <div className="reg">{loc.region} · <span className="livetag">Live</span></div>
          <div className="upd">Updated {new Date(air.now.time).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</div>
          <p className="adv">{b.advice}</p>
          <div className="chips">
            <div className="chip"><b>US AQI</b>Index scale (US EPA)</div>
            {naqi != null && <div className="chip"><b>{naqi} · {naqiCategory(naqi)}</b>India NAQI (PM2.5, indicative)</div>}
            {top && <div className="chip"><b>{top.label}</b>Main pollutant</div>}
          </div>
        </div>
      </div>
      <div className="pbs">
        {rows.map((x) => (
          <div className="pb" key={x.k} tabIndex={0} data-tip={`${x.label} · normal up to ${x.limit.toLocaleString('en-IN')} µg/m³|Now ${round1(x.val)} µg/m³. Normal is the WHO 2021 24-hour guideline.`}>
            <div className="ph2"><span>{x.label}</span><b>{round1(x.val)} <small>µg/m³</small></b></div>
            <div className="tr"><i style={{ width: `${Math.min(x.r / 4, 1) * 100}%`, background: ratioColor(x.r) }} /><u className="nm" /></div>
            <div className="cap"><span>Normal ≤ {x.limit.toLocaleString('en-IN')}</span><span>{x.r <= 1 ? 'Within normal' : `${round1(x.r)}× normal`}</span></div>
          </div>
        ))}
      </div>
      {info && (
        <div className="ov" onClick={() => setInfo(false)}>
          <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="it" onClick={(e) => e.stopPropagation()}>
            <button className="xb" style={{ float: 'right' }} onClick={() => setInfo(false)} aria-label="Close"><Icon name="x" /></button>
            <h2 id="it">What these indicators mean</h2>
            <p className="sub2">The bars compare each pollutant with its normal value, the WHO 2021 24-hour guideline. The white tick marks normal.</p>
            <dl className="idl">{INFO.map(([a, d]) => (<div key={a}><dt>{a}</dt><dd>{d}</dd></div>))}</dl>
          </div>
        </div>
      )}
    </section>
  );
}

export default function AirTodayPage() {
  return (
    <AirGate>
      {(air) => (
        <>
          <Hero air={air} />
          <div className="grid" style={{ marginTop: 16, alignItems: 'stretch' }}>
            <section className="card c4 wcard" aria-labelledby="hw">
              <h2 id="hw">Weather</h2>
              <div className="wg">
                {([['temp', `${round1(air.weather.temperature_2m)}°C`, 'Temperature'], ['drop', `${round1(air.weather.relative_humidity_2m)}%`, 'Humidity'], ['wind', `${round1(air.weather.wind_speed_10m)} km/h`, 'Wind speed'], ['compass', dirName(air.weather.wind_direction_10m), 'Wind from']] as const).map(([i, val, l]) => (
                  <div className="wt" key={l}><span className="wi"><Icon name={i} /></span><div><b>{val}</b><span className="l">{l}</span></div></div>
                ))}
              </div>
            </section>
            <TrendCard air={air} />
          </div>
          <h3 className="sec">Today’s priority actions</h3>
          <div className="grid">
            {actions(air.now.us_aqi).map((a) => (
              <article className="card c3 act" key={a.tag}>
                <span className="tag"><Icon name={a.icon} /></span><span className="note" style={{ margin: 0 }}>{a.tag}</span>
                <h4>{a.title}</h4><p>{a.why}</p><span className={`pri ${a.pri}`}>{PRI[a.pri]}</span>
              </article>
            ))}
          </div>
          <p className="note" style={{ marginTop: 16, color: '#fff', textShadow: '0 1px 6px rgba(0,0,0,.4)' }}>{air.source}. Model estimate, not a station measurement. Open-Meteo.com, CC BY 4.0.</p>
        </>
      )}
    </AirGate>
  );
}
