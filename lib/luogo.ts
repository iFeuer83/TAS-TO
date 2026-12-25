import 'server-only';
import coordinate from './coordinate.json';
export function leggiCoordinate(s?: string | null) {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(s ?? '');
  const lat = Number(m?.[1]), lon = Number(m?.[2]);
  // Territorio italiano con un po' di margine: intercetta latitudine e longitudine invertite.
  return m && lat > 35 && lat < 48 && lon > 6 && lon < 19 ? { lat, lon } : null;
}
export function luogo(r: { comune: string; coordinate: string | null }) {
  const p = leggiCoordinate(r.coordinate);
  if (p) return { ...p, preciso: true };
  const c = (coordinate as unknown as Record<string, number[]>)[r.comune];
  return c ? { lat: c[0], lon: c[1], preciso: false } : null;
}
