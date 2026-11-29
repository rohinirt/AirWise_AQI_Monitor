'use client';
import { useEffect, useRef, useState } from 'react';
import { bandFor, fmtHour } from '@/lib/aqi';
import { haversineKm } from '@/lib/geo';
import type { PlaceResult } from '@/lib/places';
import { load, type Profile } from '@/lib/profile';
import { evaluateTrip, PLACE_META } from '@/lib/rules/trip';
import type { AirPayload, Station } from '@/lib/types';
import { useApp } from './AppProvider';
import { Icon } from './Icon';

/** "Heading out today?" Search a real place, pick a time, and get a go / care / change verdict with better options. */
export function OutingPlanner({ air, stations, onPlace }: { air: AirPayload; stations: Station[]; onPlace: (p: PlaceResult | null) => void }) {
  const { loc } = useApp();
  const [go, setGo] = useState<'yes' | 'no' | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<PlaceResult[]>([]);
  const [msg, setMsg] = useState('');
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [dest, setDest] = useState<AirPayload | null>(null);
  const [hour, setHour] = useState(Math.min(22, Math.max(6, air.nowHour + 1)));
  const seq = useRef(0);

  useEffect(() => { setPlace(null); setDest(null); setQ(''); setHits([]); onPlace(null); }, [loc.lat, loc.lon]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (q.trim().length < 3 || (place && q === place.name)) { setHits([]); setMsg(''); return; }
    const my = ++seq.current;
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/places?q=${encodeURIComponent(q.trim())}&lat=${loc.lat}&lon=${loc.lon}`);
        const j = (await r.json()) as PlaceResult[] | { error: string };
        if (my !== seq.current) return;
        const list = Array.isArray(j) ? j : [];
        setHits(list); setMsg(list.length ? '' : `No match found in ${loc.name}. Try another name.`);
      } catch { if (my === seq.current) setMsg('Place search is unavailable right now.'); }
    }, 350);
    return () => clearTimeout(t);
  }, [q, loc.lat, loc.lon, loc.name, place]);

  const pick = async (p: PlaceResult) => {
    setPlace(p); setQ(p.name); setHits([]); onPlace(p); setDest(null);
    try { const r = await fetch(`/api/air?lat=${p.lat}&lon=${p.lon}`); if (r.ok) setDest((await r.json()) as AirPayload); } catch { /* fall back to city data */ }
  };

  const profile = load<Profile | null>('aw_profile', null);
  const sensitive = !!profile?.family.some((f) => f.role !== 'Adult' || f.conditions.length);
  let result: ReturnType<typeof evaluateTrip> | null = null;
  if (place) {
    const near = stations.filter((s) => s.usAqi != null).map((s) => ({ s, d: haversineKm(place.lat, place.lon, s.lat, s.lon) })).sort((a, b) => a.d - b.d);
    const ref = near[0] && near[0].d <= 15 ? near[0].s.usAqi ?? undefined : undefined;
    result = evaluateTrip({
      type: place.type, hourly: (dest ?? air).hourly, hour, nowHour: air.nowHour, sensitive, referenceAqi: ref,
      alternatives: near.slice(ref != null ? 1 : 0).map(({ s, d }) => ({ name: s.name, aqi: s.usAqi as number, distKm: d })),
    });
  }
  const T = result && result.status !== 'none' ? { ok: ['ok', 'You’re good to go', 'shield'], care: ['care', 'Go with care', 'info'], avoid: ['avoid', 'Better to change the plan', 'info'] }[result.status] : null;

  return (
    <section className="card" style={{ marginTop: 16 }} aria-labelledby="hpl">
      <h2 id="hpl" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Icon name="compass" size={18} /> Heading out today?</h2>
      <p className="note" style={{ margin: '-6px 0 12px' }}>Tell us if you’re planning to go out, and where and when. We’ll check the air, and suggest a better time or place if it isn’t ideal.</p>
      <div className="prof">
        <button className="pl" aria-pressed={go === 'yes'} onClick={() => setGo('yes')}>Yes, I’m heading out</button>
        <button className="pl" aria-pressed={go === 'no'} onClick={() => setGo('no')}>Not today</button>
      </div>
      {go === 'no' && <p className="note" style={{ margin: '14px 0 0' }}>No problem. Come back whenever your plans change, and we’ll check the air for you.</p>}
      {go === 'yes' && (<>
        <div className="frow" style={{ marginTop: 14 }}>
          <div className="fld"><label htmlFor="pq">Where are you going?</label>
            <div className="psearch"><span className="si"><Icon name="search" size={18} /></span>
              <input id="pq" type="search" autoComplete="off" placeholder={`Search a place in ${loc.name}`} value={q} onChange={(e) => { setQ(e.target.value); if (place && e.target.value !== place.name) { setPlace(null); onPlace(null); } }} />
              {hits.length > 0 && <ul className="psug" role="listbox" aria-label="Place suggestions">{hits.map((h) => (
                <li key={`${h.lat},${h.lon}`} role="option" aria-selected={false} onMouseDown={(e) => { e.preventDefault(); void pick(h); }}><Icon name="pin" size={16} /><span><b>{h.name}</b><small>{h.region} · {PLACE_META[h.type].label}</small></span></li>))}</ul>}
            </div></div>
          <div className="tsel"><label htmlFor="pt">What time?</label>
            <select id="pt" className="ctl" value={hour} onChange={(e) => setHour(+e.target.value)}>{Array.from({ length: 17 }, (_, i) => 6 + i).map((h) => <option key={h} value={h}>{fmtHour(h)}</option>)}</select></div>
        </div>
        {msg && <p className="note" style={{ margin: '8px 0 0' }}>{msg}</p>}
        {!place && !msg && <p className="note" style={{ margin: '12px 0 0' }}>Enter the place you’re heading to and we’ll check the air there.</p>}
        {place && <div className="selp"><Icon name="pin" size={14} /> <b>{place.name}</b> · {PLACE_META[place.type].label}</div>}
        {result?.status === 'none' && <p className="note" style={{ margin: '12px 0 0' }}>We don’t have a forecast for that hour yet. Try another time.</p>}
        {result && T && result.aqi != null && (<>
          <div className="verdict" style={{ marginTop: 14 }} data-status={T[0]}>
            <span className="vi"><Icon name={T[2]} size={22} /></span>
            <div><b>{T[1]}</b><p>Air near {place?.name} around {fmtHour(hour)} is US AQI ≈ {result.aqi} ({bandFor(result.aqi).name}). {result.status === 'ok' ? 'That suits this plan, so you have no issue.' : result.status === 'care' ? 'That is a bit high for this plan. Keep it short, or try the options below.' : 'That is high for this plan. Consider the options below.'}</p>{sensitive && <small>Limits are tighter because of your household.</small>}</div>
          </div>
          {result.status !== 'ok' ? (
            <div className="tg">
              {result.altTime && <div className="tile"><span className="lb"><Icon name="clock" size={16} /> Better time</span><b>{fmtHour(result.altTime.hour)}</b><span>US AQI ≈ {result.altTime.aqi}, about {Math.round(((result.aqi - result.altTime.aqi) / result.aqi) * 100)}% lower than {fmtHour(hour)}</span></div>}
              {result.altPlace && <div className="tile"><span className="lb"><Icon name="pin" size={16} /> Cleaner area</span><b>{result.altPlace.name}</b><span>Station reading US AQI ≈ {result.altPlace.aqi}, about {Math.round(result.altPlace.distKm)} km away</span></div>}
              <div className="tile wide"><span className="lb"><Icon name="spark" size={16} /> Tip for {result.meta.label.toLowerCase()}</span><span>{result.altTime || result.altPlace ? '' : 'No clearly better time or place today. '}{result.meta.tip}</span></div>
            </div>
          ) : <p className="note" style={{ margin: '10px 0 0' }}><Icon name="spark" size={14} /> {result.meta.tip}</p>}
        </>)}
      </>)}
    </section>
  );
}
