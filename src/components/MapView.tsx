'use client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import { bandFor } from '@/lib/aqi';

export interface MapPoint { id: string; name: string; lat: number; lon: number; aqi: number; note: string; dest?: boolean }

function Fit({ points, center }: { points: MapPoint[]; center: [number, number] }) {
  const map = useMap();
  const key = points.map((p) => p.id).join('|');
  useEffect(() => {
    if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lon] as [number, number])).pad(0.3));
    else map.setView(points[0] ? [points[0].lat, points[0].lon] : center, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, center[0], center[1]]);
  return null;
}

const icon = (p: MapPoint) => {
  const b = bandFor(p.aqi);
  return L.divIcon({ className: '', html: `<div class="mmk${p.dest ? ' dest' : ''}" style="--c:${b.color};color:${b.max <= 150 ? '#10201a' : '#fff'}">${p.aqi}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] });
};

/** Real OpenStreetMap map with AQI-coloured markers. Tiles: © OpenStreetMap contributors. */
export default function MapView({ points, center }: { points: MapPoint[]; center: [number, number] }) {
  return (
    <MapContainer center={center} zoom={12} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Fit points={points} center={center} />
      {points.map((p) => (
        <Marker key={p.id} position={[p.lat, p.lon]} icon={icon(p)}>
          <Popup><b>{p.name}</b><br />US AQI {p.aqi} · {bandFor(p.aqi).name}<br /><small>{p.note}</small></Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
