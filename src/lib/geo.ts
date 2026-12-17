export const POLAND_BOUNDS = { latMin: 48.9, latMax: 55.0, lngMin: 13.9, lngMax: 24.3 };
export const ROUNDS_PER_GAME = 5;
export const TIME_LIMIT_SEC = 60;
export const GRACE_SEC = 5;

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function calcScore(distanceKm: number): number {
  return Math.round(5000 * Math.exp(-distanceKm / 150));
}

/** Mnoznik czasu spada co 15 sekund; tolerancja chroni strzal przed opoznieniem sieci. */
export function timeFactor(elapsedSec: number): number {
  if (elapsedSec > TIME_LIMIT_SEC + GRACE_SEC) return 0;
  if (elapsedSec < 15) return 1;
  if (elapsedSec < 30) return 0.75;
  if (elapsedSec < 45) return 0.5;
  return 0.25;
}

export function inPoland(lat: number, lng: number): boolean {
  const b = POLAND_BOUNDS;
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= b.latMin && lat <= b.latMax && lng >= b.lngMin && lng <= b.lngMax
  );
}
