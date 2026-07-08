"use client";
import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Circle, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const PinIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function ClickHandler({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

// Keeps the view centered on the selected point when it changes from outside
// (e.g. the "use my location" button), without fighting the user's panning.
function Recenter({ lat, lon }: { lat: number | null; lon: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lon != null) map.setView([lat, lon], Math.max(map.getZoom(), 15));
  }, [lat, lon]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function LocationPickerMap({
  lat,
  lon,
  radius = 200,
  onPick,
}: {
  lat: number | null;
  lon: number | null;
  radius?: number;
  onPick: (lat: number, lon: number) => void;
}) {
  const hasPoint = lat != null && lon != null;
  const center: [number, number] = hasPoint ? [lat as number, lon as number] : [41.3111, 69.2401];

  return (
    <MapContainer center={center} zoom={hasPoint ? 15 : 12} style={{ height: "100%", width: "100%" }} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPick={onPick} />
      <Recenter lat={lat} lon={lon} />
      {hasPoint && (
        <>
          <Marker
            position={[lat as number, lon as number]}
            icon={PinIcon}
            draggable
            eventHandlers={{
              dragend: (e) => {
                const p = (e.target as L.Marker).getLatLng();
                onPick(p.lat, p.lng);
              },
            }}
          />
          <Circle center={[lat as number, lon as number]} radius={radius} pathOptions={{ color: "#2563eb", fillColor: "#3b82f6", fillOpacity: 0.12 }} />
        </>
      )}
    </MapContainer>
  );
}
