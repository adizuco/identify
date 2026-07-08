"use client";
import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const WorkerIcon = L.divIcon({
  className: 'worker-marker',
  html: `<div style="
    width: 36px;
    height: 36px;
    background: #4f46e5;
    border: 3px solid white;
    border-radius: 50%;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: 700;
    font-size: 14px;
  ">👤</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const StaleIcon = L.divIcon({
  className: 'worker-marker',
  html: `<div style="
    width: 36px;
    height: 36px;
    background: #f59e0b;
    border: 3px solid white;
    border-radius: 50%;
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: 700;
    font-size: 14px;
  ">⏱</div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

interface Worker {
  id: number;
  full_name: string;
  avatar_url: string | null;
  last_lat: number;
  last_lng: number;
  last_location_at: string;
  position?: string;
}

function FocusOn({ workers, selectedId }: { workers: Worker[]; selectedId: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (selectedId == null) return;
    const w = workers.find((x) => x.id === selectedId);
    if (w) map.setView([w.last_lat, w.last_lng], 17);
  }, [selectedId, workers, map]);
  return null;
}

export default function WorkersLiveMap({
  workers,
  center,
  selectedId,
  onSelect,
}: {
  workers: Worker[];
  center: [number, number];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        attribution='&copy; OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FocusOn workers={workers} selectedId={selectedId} />
      {workers.map((w) => {
        const mins = Math.floor((Date.now() - new Date(w.last_location_at).getTime()) / 60000);
        const stale = mins > 10;
        return (
          <Marker
            key={w.id}
            position={[w.last_lat, w.last_lng]}
            icon={stale ? StaleIcon : WorkerIcon}
            eventHandlers={{ click: () => onSelect(w.id) }}
          >
            <Popup>
              <div className="font-bold">{w.full_name}</div>
              {w.position && <div className="text-xs text-gray-500">{w.position}</div>}
              <div className="text-xs mt-1">
                {mins < 1 ? 'hozir yangilangan' : `${mins} daqiqa oldin`}
              </div>
              <div className="text-xs text-gray-400 mt-1">
                {w.last_lat.toFixed(5)}, {w.last_lng.toFixed(5)}
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
