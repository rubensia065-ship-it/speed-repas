"use client";

import { useMemo, useRef } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type MapPosition = { lat: number; lng: number };

const pinIcon = L.divIcon({
  className: "",
  html: `<span style="display:grid;place-items:center;width:34px;height:42px;filter:drop-shadow(0 6px 8px rgba(33,26,20,.35))">
    <svg width="34" height="42" viewBox="0 0 34 42" fill="none" aria-hidden="true">
      <path d="M17 1C8.7 1 2 7.6 2 15.8 2 27 17 41 17 41s15-14 15-25.2C32 7.6 25.3 1 17 1Z" fill="#f05a28" stroke="#fffdf9" stroke-width="2"/>
      <circle cx="17" cy="15.5" r="5.5" fill="#fffdf9"/>
    </svg>
  </span>`,
  iconSize: [34, 42],
  iconAnchor: [17, 41],
});

function MapClickHandler({
  onSelect,
}: {
  onSelect: (position: MapPosition) => void;
}) {
  useMapEvents({
    click(event) {
      onSelect({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
}

export function LocationPicker({
  position,
  recenterKey,
  onPositionChange,
}: {
  position: MapPosition;
  recenterKey: number;
  onPositionChange: (position: MapPosition) => void;
}) {
  const markerRef = useRef<L.Marker | null>(null);

  const eventHandlers = useMemo(
    () => ({
      dragend() {
        const marker = markerRef.current;
        if (!marker) return;
        const { lat, lng } = marker.getLatLng();
        onPositionChange({ lat, lng });
      },
    }),
    [onPositionChange],
  );

  return (
    <div
      role="region"
      aria-label="Carte de votre position de livraison"
      className="relative isolate h-64 w-full overflow-hidden rounded-2xl border border-line bg-cream-deep sm:h-72"
    >
      <MapContainer
        key={`map-${recenterKey}`}
        center={[position.lat, position.lng]}
        zoom={16}
        scrollWheelZoom={false}
        className="size-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />
        <MapClickHandler onSelect={onPositionChange} />
        <Marker
          position={[position.lat, position.lng]}
          icon={pinIcon}
          draggable
          ref={markerRef}
          eventHandlers={eventHandlers}
        />
      </MapContainer>
    </div>
  );
}
