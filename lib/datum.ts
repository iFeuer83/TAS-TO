import { daUtm } from './coordinate';

/* Datum usati in Italia oltre al WGS84: ellissoide internazionale e spostamento (metri, secondi d'arco, ppm)
   per l'Italia peninsulare. Precisione di qualche metro. */
const A = 6378388, F = 1 / 297, E2 = F * (2 - F);
const DATUM = [
  { nome: /ED ?50|EUROPEAN.*(19)?50/i, t: [-87, -98, -121, 0, 0, 0, 0] },
  { nome: /MONTE.?MARIO|ROMA? ?(19)?40|ROME/i, t: [-104.1, -49.1, -9.9, 0.971, -2.917, 0.714, -11.68] }
];

function inWgs(lat: number, lon: number, t: number[]): [number, number] {
  const r = Math.PI / 180, n = A / Math.sqrt(1 - E2 * Math.sin(lat * r) ** 2);
  const x = n * Math.cos(lat * r) * Math.cos(lon * r), y = n * Math.cos(lat * r) * Math.sin(lon * r), z = n * (1 - E2) * Math.sin(lat * r);
  const [rx, ry, rz] = t.slice(3, 6).map(s => s * r / 3600), m = 1 + t[6] / 1e6;
  const X = t[0] + m * (x - rz * y + ry * z), Y = t[1] + m * (rz * x + y - rx * z), Z = t[2] + m * (-ry * x + rx * y + z);
  const a = 6378137, e2 = 0.00669437999014, p = Math.hypot(X, Y);
  let f = Math.atan2(Z, p * (1 - e2));
  for (let i = 0; i < 4; i++) { const v = a / Math.sqrt(1 - e2 * Math.sin(f) ** 2); f = Math.atan2(Z + e2 * v * Math.sin(f), p); }
  return [+(f / r).toFixed(6), +(Math.atan2(Y, X) / r).toFixed(6)];
}

/** Da un vertice del file a latitudine e longitudine WGS84; null se datum o proiezione non si conoscono. */
export function convertitore(datum: string, proiezione: string, fuso: number): ((x: number, y: number) => [number, number]) | null {
  if (proiezione !== 'GEOGRAPHIC' && proiezione !== 'UTM') return null;
  const gradi = proiezione === 'GEOGRAPHIC';
  if (/^(WGS ?84|ETRS ?89)/i.test(datum)) return (x, y) => { if (gradi) return [+y.toFixed(6), +x.toFixed(6)]; const p = daUtm(fuso, x, y); return [p.lat, p.lon]; };
  const d = DATUM.find(v => v.nome.test(datum));
  if (!d) return null;
  return (x, y) => { const p = gradi ? { lat: y, lon: x } : daUtm(fuso, x, y, A, E2); return inWgs(p.lat, p.lon, d.t); };
}
