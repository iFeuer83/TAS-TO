import 'server-only';
import comuni from './comuni-coordinate.json';
/** Per meteo ed effemeridi basta il comune della ricerca. */
export function luogo(r: { comune: string }) {
  const c = (comuni as unknown as Record<string, number[]>)[r.comune];
  return c ? { lat: c[0], lon: c[1] } : null;
}
