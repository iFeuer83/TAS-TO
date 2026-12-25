export type Punto = { lat: number; lon: number };
export const ESEMPI = 'per esempio 45.0703, 7.6869 oppure 45°04\'13" N 7°41\'13" E oppure 32T 396600 4991700';

/** Da UTM WGS84 a gradi (formule di Snyder, precisione ben sotto il metro). */
function daUtm(fuso: number, est: number, nord: number): Punto {
  const a = 6378137, e2 = 0.00669437999014, k = 0.9996, ep = e2 / (1 - e2), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = nord / k / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const f = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const c = ep * Math.cos(f) ** 2, t = Math.tan(f) ** 2, s = 1 - e2 * Math.sin(f) ** 2, n = a / Math.sqrt(s), r = a * (1 - e2) / s ** 1.5, d = (est - 500000) / (n * k);
  const lat = f - (n * Math.tan(f) / r) * (d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep) * d ** 4 / 24 + (61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep - 3 * c ** 2) * d ** 6 / 720);
  const lon = (d - (1 + 2 * t + c) * d ** 3 / 6 + (5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep + 24 * t ** 2) * d ** 5 / 120) / Math.cos(f);
  const g = 180 / Math.PI;
  return { lat: +(lat * g).toFixed(6), lon: +(lon * g + fuso * 6 - 183).toFixed(6) };
}

/** Accetta gradi decimali, gradi e primi, gradi primi e secondi, UTM WGS84 (fuso 32 se non indicato). */
export function leggiCoordinate(testo?: string | null): Punto | null {
  const s = String(testo ?? '').toUpperCase().replace(/[’′]/g, "'").replace(/[”″]|''/g, '"').replace(/º/g, '°').trim();
  let p: Punto | null = null;
  const utm = /^(?:UTM\s*)?(?:(3[1-4])\s*[STN]?\s+)?E?\s*(\d{6})(?:\.\d+)?\s*M?E?\s*[,; ]\s*N?\s*(\d{7})(?:\.\d+)?\s*M?N?$/.exec(s);
  if (utm) p = daUtm(Number(utm[1] ?? 32), Number(utm[2]), Number(utm[3]));
  else if (s.includes('°')) {
    const v = [...s.matchAll(/([NE])?\s*(\d{1,3}(?:[.,]\d+)?)\s*°\s*(?:(\d{1,2}(?:[.,]\d+)?)\s*'\s*)?(?:(\d{1,2}(?:[.,]\d+)?)\s*"\s*)?([NE])?/g)].map(m => ({ asse: m[5] ?? m[1], g: [m[2], m[3], m[4]].reduce((t, x, i) => t + Number((x ?? '0').replace(',', '.')) / 60 ** i, 0) }));
    if (v.length === 2) { const [a, b] = v[0].asse === 'E' || v[1].asse === 'N' ? [v[1], v[0]] : v; p = { lat: +a.g.toFixed(6), lon: +b.g.toFixed(6) }; }
  } else {
    const m = /^(\d{1,2}(?:\.\d+)?)\s*[,; ]\s*(\d{1,2}(?:\.\d+)?)$/.exec(s);
    if (m) p = { lat: Number(m[1]), lon: Number(m[2]) };
  }
  // Territorio italiano con un po' di margine: intercetta anche latitudine e longitudine invertite.
  return p && p.lat > 35 && p.lat < 48 && p.lon > 6 && p.lon < 19 ? p : null;
}
