"use client";
import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix for default marker icon in Leaflet + Next.js
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface Point {
  id: number;
  name: string;
  lat: number;
  lon: number;
}

function ChangeView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  map.setView(center, zoom);
  return null;
}

export default function CompanyMap({ 
    companies, 
    center 
}: { 
    companies: Point[], 
    center?: [number, number] 
}) {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) return <div className="h-[450px] bg-gray-100 flex items-center justify-center">Xarita yuklanmoqda...</div>;

  const defaultCenter: [number, number] = center || (companies.length > 0 ? [companies[0].lat, companies[0].lon] : [41.3111, 69.2401]);

  return (
    <MapContainer 
      center={defaultCenter} 
      zoom={12} 
      style={{ height: "100%", width: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {companies.map((company) => (
        <Marker key={company.id} position={[company.lat, company.lon]}>
          <Popup>
            <div className="font-bold">{company.name}</div>
            <div className="text-xs text-gray-500">ID: {company.id}</div>
            <div className="text-xs">{company.lat}, {company.lon}</div>
          </Popup>
        </Marker>
      ))}
      {center && <ChangeView center={center} zoom={15} />}
    </MapContainer>
  );
}
