"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import { Button } from "@/components/ui/button";

const DEFAULT_CENTER: [number, number] = [51.5074, -0.1278];

function pinIcon() {
  const html =
    '<div style="width:28px;height:28px;border-radius:9999px;background:#C1432F;border:3px solid #FBFAF7;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>';
  return L.divIcon({ html, className: "", iconSize: [28, 28], iconAnchor: [14, 14] });
}

function ClickCapture({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function PinPicker({
  onConfirm,
  onCancel,
}: {
  onConfirm: (lat: number, lng: number) => void;
  onCancel: () => void;
}) {
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [picked, setPicked] = useState<[number, number] | null>(null);

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCenter([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { timeout: 8000 },
    );
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="h-64 w-full overflow-hidden rounded-2xl border border-border">
        <MapContainer center={center} zoom={14} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          <ClickCapture onPick={(lat, lng) => setPicked([lat, lng])} />
          {picked && <Marker position={picked} icon={pinIcon()} />}
        </MapContainer>
      </div>
      <p className="text-xs text-muted">Tap the map to drop a pin at the cafe&apos;s location.</p>
      <div className="flex gap-2">
        <Button type="button" disabled={!picked} onClick={() => picked && onConfirm(picked[0], picked[1])}>
          Use this location
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
