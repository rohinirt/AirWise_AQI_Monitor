'use client';
import { useEffect, useRef, useState } from 'react';
import type { PlaceHit } from '@/lib/types';
import { Icon } from './Icon';
import { useApp } from './AppProvider';

/** City/area search (Open-Meteo geocoding through /api/geocode) and GPS detection. */
export function LocationSearch() {
  const { setLoc } = useApp();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [msg, setMsg] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (q.trim().length < 2) { setHits([]); return; }
    const my = ++seq.current;
    timer.current = setTimeout(async () => {
      try {
        const r = await fetch(`/api/geocode?q=${encodeURIComponent(q.trim())}`);
        const j = (await r.json()) as PlaceHit[] | { error: string };
        if (my === seq.current) { setHits(Array.isArray(j) ? j : []); setOpen(true); setActive(-1); }
      } catch { if (my === seq.current) setHits([]); }
    }, 250);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [q]);

  const pick = (h: PlaceHit) => { setLoc({ name: h.name, region: h.region, lat: h.lat, lon: h.lon }); setQ(''); setOpen(false); setMsg(''); };

  const gps = () => {
    if (!navigator.geolocation) { setMsg('Location is not available here. Please search instead.'); return; }
    setMsg('Finding your location…');
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const { latitude: lat, longitude: lon } = p.coords;
        try {
          const r = await fetch(`/api/reverse?lat=${lat}&lon=${lon}`);
          const j = (await r.json()) as { name?: string; region?: string };
          setLoc({ name: j.name ?? 'Your location', region: j.region ?? 'India', lat, lon, gps: true });
        } catch { setLoc({ name: 'Your location', region: 'India', lat, lon, gps: true }); }
        setMsg('');
      },
      (err) => setMsg(err.code === 1 ? 'Location permission was denied. You can search instead.' : 'Could not get your location. Please search instead.'),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <div className="search" role="search">
      <span className="si"><Icon name="search" size={18} /></span>
      <input
        type="search" placeholder="Search city or area" autoComplete="off" aria-label="Search for a location" aria-expanded={open && hits.length > 0} aria-controls="sug"
        value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => hits.length && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          else if (e.key === 'Enter' && hits.length) { e.preventDefault(); pick(hits[Math.max(0, active)]); }
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      <button className="gpsb" type="button" onClick={gps} aria-label="Detect my location using GPS"><Icon name="locate" size={16} />Use GPS</button>
      {open && q.trim().length >= 2 && (
        <ul id="sug" role="listbox" aria-label="Location suggestions">
          {hits.length === 0 && <li className="none">No match found. Try a nearby city.</li>}
          {hits.map((h, i) => (
            <li key={`${h.lat},${h.lon}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(h); }}>
              <Icon name="pin" size={16} /><span><b>{h.name}</b><small>{h.region}</small></span>
            </li>
          ))}
        </ul>
      )}
      <div className="lmsg" role="status" aria-live="polite">{msg}</div>
    </div>
  );
}
