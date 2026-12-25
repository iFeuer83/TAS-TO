import 'server-only';
import comuni from './comuni-coordinate.json';
import { leggiCoordinate } from './coordinate';
export function luogo(r: { comune: string; coordinate: string | null }) {
  const p = leggiCoordinate(r.coordinate);
  if (p) return p;
  const c = (comuni as unknown as Record<string, number[]>)[r.comune];
  return c ? { lat: c[0], lon: c[1] } : null;
}
