"use client";

import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

export type LatLng = { lat: number; lng: number };

const POLAND_BOUNDS: [[number, number], [number, number]] = [[48.9, 13.9], [55.0, 24.3]];
const MAP_CENTER: [number, number] = [52.1, 19.4];
const ROUND_START_ZOOM = 7;

function ClickHandler({ enabled, onPick }: { enabled: boolean; onPick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      if (enabled) onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

function FitResult({ guess, actual, roundId }: { guess: LatLng | null; actual: LatLng | null; roundId: string }) {
  const map = useMap();
  const lastRoundId = useRef(roundId);

  useEffect(() => {
    if (actual && guess) {
      map.fitBounds([[guess.lat, guess.lng], [actual.lat, actual.lng]], {
        padding: [40, 40], maxZoom: 7, animate: true, duration: 0.5,
      });
    } else if (actual) {
      map.setView([actual.lat, actual.lng], Math.min(map.getZoom(), 6), {
        animate: true, duration: 0.5,
      });
    } else if (lastRoundId.current !== roundId) {
      map.setView(MAP_CENTER, ROUND_START_ZOOM, { animate: true, duration: 0.5 });
    }
    lastRoundId.current = roundId;
  }, [guess, actual, map, roundId]);
  return null;
}

type Props = {
  guess: LatLng | null;
  actual: LatLng | null;
  actualLabel?: string;
  roundId: string;
  canPick: boolean;
  onPick: (p: LatLng) => void;
};

export default function LeafletMap({ guess, actual, actualLabel, roundId, canPick, onPick }: Props) {
  return (
    <MapContainer
      center={MAP_CENTER}
      zoom={ROUND_START_ZOOM}
      maxBounds={POLAND_BOUNDS}
      maxBoundsViscosity={1}
      minZoom={5}
      maxZoom={10}
      zoomSnap={0.5}
      zoomDelta={0.5}
      wheelPxPerZoomLevel={120}
      style={{ height: "100%", width: "100%", cursor: canPick ? "crosshair" : "grab" }}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png?key=cb1_5rvu_1_17662e92cca97531dce40113"
        attribution='&copy; OpenStreetMap &copy; CARTO'
      />
      <ClickHandler enabled={canPick} onPick={onPick} />
      <FitResult guess={guess} actual={actual} roundId={roundId} />
      {guess && (
        <CircleMarker center={[guess.lat, guess.lng]} radius={9}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#e11d48", fillOpacity: 1 }} />
      )}
      {actual && (
        <CircleMarker center={[actual.lat, actual.lng]} radius={9}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}>
          {actualLabel && <Tooltip permanent direction="top">{actualLabel}</Tooltip>}
        </CircleMarker>
      )}
      {guess && actual && (
        <Polyline positions={[[guess.lat, guess.lng], [actual.lat, actual.lng]]}
          pathOptions={{ color: "#334155", weight: 3, dashArray: "6 6" }} />
      )}
    </MapContainer>
  );
}
