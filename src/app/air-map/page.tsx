'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import { AirGate } from '@/components/AirGate';
import { useApp } from '@/components/AppProvider';
import type { MapPoint } from '@/components/MapView';
import { OutingPlanner } from '@/components/OutingPlanner';
import { bandFor, round1 } from '@/lib/aqi';
import type { PlaceResult } from '@/lib/places';
import { ALTERNATIVES, savings, VEHICLES, type AltName, type VehicleName } from '@/lib/rules/impact';
import type { AirPayload, Station } from '@/lib/types';

const MapView = dynamic(() => import('@/components/MapView'), { ssr: false, loading: () => <div className="mapbox" style={{ display: 'grid', placeItems: 'center' }}>Loading map…</div> });

interface StationsResp { configured: boolean; stations: Station[] }

function Calculator({ aqi }: { aqi: number }) {
  const [veh, setVeh] = useState<VehicleName>('Petrol scooter');
  const [alt, setAlt] = useState<AltName>('Metro');
  const [km, setKm] = useState(8), [days, setDays] = useState(5), [price, setPrice] = useState(105);
  const s = savings(km * 2 * days, veh, alt, price);
  const base = ((km * 2 * days) / VEHICLES[veh].kmpl) * VEHICLES[veh].ef; // kg CO₂ per week with your own vehicle
  const after = Math.max(0, base - s.co2Kg);
  const periods = [['Week', 1], ['Month', 4.33], ['Year', 52]] as const;
  return (
    <div className="grid" style={{ marginTop: 16 }}>
      <section className="card c5" aria-labelledby="hs"><h2 id="hs">Your regular trip</h2>
        <div className="q"><label>Your vehicle</label><div className="prof">{(Object.keys(VEHICLES) as VehicleName[]).map((v) => <button key={v} className="pl" aria-pressed={veh === v} onClick={() => setVeh(v)}>{v}</button>)}</div></div>
        <div className="q"><label>Alternative to try</label><div className="prof">{(Object.keys(ALTERNATIVES) as AltName[]).map((v) => <button key={v} className="pl" aria-pressed={alt === v} onClick={() => setAlt(v)}>{v}</button>)}</div></div>
        <div className="q"><label htmlFor="km">One-way distance: <b>{km} km</b></label><input id="km" type="range" min={1} max={40} value={km} onChange={(e) => setKm(+e.target.value)} /></div>
        <div className="q"><label htmlFor="dy">Days per week: <b>{days}</b></label><input id="dy" type="range" min={1} max={7} value={days} onChange={(e) => setDays(+e.target.value)} /></div>
        <div className="q"><label htmlFor="pr">Fuel price (₹ per litre, check your local pump)</label><input id="pr" className="ctl" type="number" min={50} max={200} value={price} onChange={(e) => setPrice(Math.min(200, Math.max(50, +e.target.value || 105)))} /></div>
        <p className="note">Today’s US AQI is {aqi}. {aqi > 100 ? 'On days like this, public transport or a shared ride keeps you out of solo open traffic.' : 'Pick whichever option fits your routine.'}</p></section>
      <section className="card c7" aria-labelledby="hx"><h2 id="hx">What you could save with {alt.toLowerCase()}</h2>
        <div className="kpis">
          <div className="kpi"><b>{round1(s.fuelL)} L</b><span>Fuel saved per week</span></div><div className="kpi"><b>₹{Math.round(s.cost).toLocaleString('en-IN')}</b><span>Fuel cost saved per week</span></div>
          <div className="kpi"><b>{round1(s.co2Kg)} kg</b><span>CO₂ avoided per week</span></div><div className="kpi"><b>{Math.round(s.km)} km</b><span>Own-vehicle km avoided per week</span></div>
        </div>
        <p style={{ margin: '4px 0 0' }}>CO₂ per week now: <b>{round1(base)} kg</b></p>
        <div className="bar" role="img" aria-label={`CO₂ per week now ${round1(base)} kilograms`}><i style={{ width: '100%', background: '#ef4444' }} /></div>
        <p style={{ margin: 0 }}>With {alt.toLowerCase()}: <b>{round1(after)} kg</b></p>
        <div className="bar" role="img" aria-label={`CO₂ per week with ${alt.toLowerCase()} ${round1(after)} kilograms`}><i style={{ width: `${base ? (after / base) * 100 : 0}%`, background: '#4ade80' }} /></div>
        <div className="scroll"><table className="tbl"><thead><tr><th>Period</th><th>Fuel</th><th>Fuel cost</th><th>CO₂</th><th>Km avoided</th></tr></thead>
          <tbody>{periods.map(([n, m]) => <tr key={n}><td>{n}</td><td>{round1(s.fuelL * m)} L</td><td>₹{Math.round(s.cost * m).toLocaleString('en-IN')}</td><td>{round1(s.co2Kg * m)} kg</td><td>{Math.round(s.km * m).toLocaleString('en-IN')} km</td></tr>)}</tbody></table></div>
        <details className="as"><summary>How these estimates are calculated</summary><ul><li>Round trips on {days} days a week, 4.33 weeks a month, 52 weeks a year.</li><li>Fuel economy: scooter 45 km/L, petrol car 14, diesel car 16. Tailpipe CO₂: petrol 2.31 kg and diesel 2.68 kg per litre.</li><li>Metro 0.03 and bus 0.05 kg CO₂ per passenger-km. Carpool splits emissions between 3. Combining errands assumes 35% less distance.</li><li>Savings count fuel only. These are estimates, not measurements.</li></ul></details></section>
    </div>
  );
}

function AirMap({ air }: { air: AirPayload }) {
  const { loc } = useApp();
  const [st, setSt] = useState<StationsResp | null>(null);
  const [dest, setDest] = useState<PlaceResult | null>(null);
  useEffect(() => {
    const ctl = new AbortController();
    setSt(null);
    fetch(`/api/stations?lat=${loc.lat}&lon=${loc.lon}`, { signal: ctl.signal }).then((r) => r.json()).then((j: StationsResp) => setSt(j)).catch(() => setSt({ configured: false, stations: [] }));
    return () => ctl.abort();
  }, [loc.lat, loc.lon]);

  const stations = st?.stations ?? [];
  const points = useMemo<MapPoint[]>(() => {
    const pts: MapPoint[] = stations.filter((s) => s.usAqi != null).map((s) => ({ id: `s${s.id}`, name: s.name, lat: s.lat, lon: s.lon, aqi: s.usAqi as number, note: `${s.provider} station, PM2.5-based${s.stale ? ' (older reading)' : ''}` }));
    if (!pts.length) pts.push({ id: 'city', name: loc.name, lat: loc.lat, lon: loc.lon, aqi: air.now.us_aqi, note: 'Model estimate for this area' });
    if (dest) pts.push({ id: 'dest', name: dest.name, lat: dest.lat, lon: dest.lon, aqi: air.now.us_aqi, note: 'Your destination (area estimate)', dest: true });
    return pts;
  }, [stations, loc, air, dest]);

  return (
    <>
      <div className="grid">
        <section className="card c8" aria-labelledby="hm"><h2 id="hm">Neighbourhood air quality map</h2>
          <div className="mapbox"><MapView points={points} center={[loc.lat, loc.lon]} /></div>
          <p className="note">Markers show US AQI. {stations.length ? 'Station readings come from OpenAQ (including CPCB stations), converted from PM2.5.' : 'Showing the model estimate for this area.'}</p></section>
        <section className="card c4" aria-labelledby="hc"><h2 id="hc">Monitoring stations</h2>
          {!st && <p className="note">Loading stations…</p>}
          {st && !st.configured && <p className="note">Real station readings need a free OpenAQ key. Add OPENAQ_API_KEY to your environment variables, then redeploy.</p>}
          {st?.configured && !stations.length && <p className="note">No recent stations were found near {loc.name}.</p>}
          {stations.map((s) => (
            <div key={s.id} className="logrow"><span><b>{s.name}</b><br /><small className="note">{s.distKm} km · {s.updated ? new Date(s.updated).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'time unknown'}{s.stale ? ' · older' : ''}</small></span>
              <span className="badge" style={{ background: bandFor(s.usAqi ?? 0).color, color: '#10201a' }}>{s.usAqi ?? '–'}</span></div>
          ))}</section>
      </div>
      <OutingPlanner air={air} stations={stations} onPlace={setDest} />
      <h3 className="sec">Lower-emission ways to get around</h3>
      <Calculator aqi={air.now.us_aqi} />
    </>
  );
}
export default function AirMapPage() { return <AirGate>{(air) => <AirMap air={air} />}</AirGate>; }
