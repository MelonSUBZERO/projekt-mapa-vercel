"use client";

import { Fragment, useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { inPoland } from "@/lib/geo";
import "leaflet/dist/leaflet.css";

export type LatLng = { lat: number; lng: number };

const POLAND_BOUNDS: [[number, number], [number, number]] = [[48.9, 13.9], [55.0, 24.3]];
const MAP_CENTER: [number, number] = [52.1, 19.4];
const ROUND_START_ZOOM = 7;

function ClickHandler({ enabled, onPick, onInvalidPick }: {
  enabled: boolean; onPick: (p: LatLng) => void; onInvalidPick: () => void;
}) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      const point = { lat: e.latlng.lat, lng: e.latlng.lng };
      if (inPoland(point.lat, point.lng)) onPick(point);
      else onInvalidPick();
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

type SummaryRound = { number: number; city: string; score: number; guess: LatLng | null; actual: LatLng };

function FitSummary({ rounds }: { rounds: SummaryRound[] }) {
  const map = useMap();

  useEffect(() => {
    const points = rounds.flatMap((round) => [
      [round.actual.lat, round.actual.lng] as [number, number],
      ...(round.guess ? [[round.guess.lat, round.guess.lng] as [number, number]] : []),
    ]);
    if (points.length > 1) {
      map.fitBounds(points, { padding: [36, 36], maxZoom: 7, animate: false });
    } else if (points.length === 1) {
      map.setView(points[0], 7, { animate: false });
    }
  }, [map, rounds]);

  return null;
}

type Props = {
  guess: LatLng | null;
  actual: LatLng | null;
  actualLabel?: string;
  roundId: string;
  canPick: boolean;
  onPick: (p: LatLng) => void;
  onInvalidPick?: () => void;
  summaryRounds?: SummaryRound[];
  hoveredRound?: number | null;
};

export default function LeafletMap({ guess, actual, actualLabel, roundId, canPick, onPick, onInvalidPick, summaryRounds, hoveredRound }: Props) {
  const isSummary = !!summaryRounds;
  const roundColors = ["#e11d48", "#7c3aed", "#2563eb", "#d97706", "#0891b2"];
  const orderedSummaryRounds = summaryRounds
    ? [...summaryRounds].sort((a, b) => Number(a.number === hoveredRound) - Number(b.number === hoveredRound))
    : [];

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
      {!isSummary && <ClickHandler enabled={canPick} onPick={onPick} onInvalidPick={onInvalidPick ?? (() => {})} />}
      {isSummary
        ? <FitSummary rounds={summaryRounds ?? []} />
        : <FitResult guess={guess} actual={actual} roundId={roundId} />}
      {!isSummary && guess && (
        <CircleMarker center={[guess.lat, guess.lng]} radius={9}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#e11d48", fillOpacity: 1 }} />
      )}
      {!isSummary && actual && (
        <CircleMarker center={[actual.lat, actual.lng]} radius={9}
          pathOptions={{ color: "#fff", weight: 2, fillColor: "#16a34a", fillOpacity: 1 }}>
          {actualLabel && <Tooltip permanent direction="top">{actualLabel}</Tooltip>}
        </CircleMarker>
      )}
      {!isSummary && guess && actual && (
        <Polyline positions={[[guess.lat, guess.lng], [actual.lat, actual.lng]]}
          pathOptions={{ color: "#334155", weight: 3, dashArray: "6 6" }} />
      )}
      {orderedSummaryRounds.map((round) => {
        const color = roundColors[(round.number - 1) % roundColors.length];
        const opacity = hoveredRound == null || hoveredRound === round.number ? 1 : 0.16;
        return (
          <Fragment key={round.number}>
            {round.guess && (
              <>
                <Polyline positions={[[round.guess.lat, round.guess.lng], [round.actual.lat, round.actual.lng]]}
                  pathOptions={{ color, weight: 3, opacity: opacity * 0.8, dashArray: "6 6" }} />
                <CircleMarker center={[round.guess.lat, round.guess.lng]} radius={8}
                  pathOptions={{ color: "#fff", weight: 2, opacity, fillColor: color, fillOpacity: opacity }}>
                  {(hoveredRound == null || hoveredRound === round.number) && (
                    <Tooltip permanent direction="bottom">Strzał {round.number}</Tooltip>
                  )}
                </CircleMarker>
              </>
            )}
            <CircleMarker center={[round.actual.lat, round.actual.lng]} radius={8}
              pathOptions={{ color: "#fff", weight: 2, opacity, fillColor: "#16a34a", fillOpacity: opacity }}>
              {(hoveredRound == null || hoveredRound === round.number) && (
                <Tooltip permanent direction="top">R{round.number}: {round.city}</Tooltip>
              )}
            </CircleMarker>
          </Fragment>
        );
      })}
    </MapContainer>
  );
}
