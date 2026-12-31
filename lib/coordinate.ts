export type Punto = { lat: number; lon: number };
export const ESEMPI = 'per esempio 45.07030 7.68690, oppure 45° 04\' 13.080" N 7° 41\' 12.840" E, oppure 45° 04.21800\' N 7° 41.21400\' E';

/** Da UTM WGS84 a gradi (formule di Snyder, precisione ben sotto il metro). */
export function daUtm(fuso: number, est: number, nord: number, a = 6378137, e2 = 0.00669437999014): Punto {
  const k = 0.9996, ep = e2 / (1 - e2), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const mu = nord / k / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256));
  const f = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * Math.sin(8 * mu);
  const c = ep * Math.cos(f) ** 2, t = Math.tan(f) ** 2, s = 1 - e2 * Math.sin(f) ** 2, n = a / Math.sqrt(s), r = a * (1 - e2) / s ** 1.5, d = (est - 500000) / (n * k);
  const lat = f - (n * Math.tan(f) / r) * (d ** 2 / 2 - (5 + 3 * t + 10 * c - 4 * c ** 2 - 9 * ep) * d ** 4 / 24 + (61 + 90 * t + 298 * c + 45 * t ** 2 - 252 * ep - 3 * c ** 2) * d ** 6 / 720);
  const lon = (d - (1 + 2 * t + c) * d ** 3 / 6 + (5 - 2 * c + 28 * t - 3 * c ** 2 + 8 * ep + 24 * t ** 2) * d ** 5 / 120) / Math.cos(f);
  const g = 180 / Math.PI;
  return { lat: +(lat * g).toFixed(6), lon: +(lon * g + fuso * 6 - 183).toFixed(6) };
}

const MASSIMI = [Infinity, 60, 60];
/** Accetta gradi decimali, gradi e primi, gradi primi e secondi (anche senza simboli: 45 4 13.08 7 41 12.84) e UTM WGS84. */
export function leggiCoordinate(testo?: string | null): Punto | null {
  const s = String(testo ?? '').toUpperCase().trim();
  let p: Punto | null = null;
  const utm = /^(?:UTM\s*)?(?:(3[1-4])\s*[STN]?\s+)?E?\s*(\d{6})(?:\.\d+)?\s*M?E?\s*[,; ]\s*N?\s*(\d{7})(?:\.\d+)?\s*M?N?$/.exec(s);
  if (utm) p = daUtm(Number(utm[1] ?? 32), Number(utm[2]), Number(utm[3]));
  else if (/^[\d\s.,;:°º'’′"”″NE+-]+$/.test(s) && !/-/.test(s)) {
    // La virgola e' decimale solo se non ci sono punti: "45,0703 7,6869" ma "45.0703,7.6869".
    const t = s.includes('.') ? s.replace(/,/g, ' ') : s.replace(/,(?=\d)/g, '.'), n = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number), k = n.length / 2;
    if (k === 1 || k === 2 || k === 3) {
      const parti = [n.slice(0, k), n.slice(k)], valide = parti.every(x => x.every((v, i) => v < MASSIMI[i] && (i === k - 1 || Number.isInteger(v))));
      const [a, b] = parti.map(x => x.reduce((tot, v, i) => tot + v / 60 ** i, 0));
      const lettere = t.replace(/[^NE]/g, ''), scambiate = lettere === 'EN';
      if (valide && ['', 'NE', 'EN'].includes(lettere)) p = scambiate ? { lat: b, lon: a } : { lat: a, lon: b };
    }
  }
  // Territorio italiano con un po' di margine: intercetta anche latitudine e longitudine invertite.
  return p && p.lat > 35 && p.lat < 48 && p.lon > 6 && p.lon < 19 ? p : null;
}

/** In quale dei tre formati e' scritto un testo: 0 gradi decimali (o UTM), 1 gradi primi secondi, 2 gradi e primi. */
export function formatoDi(testo?: string | null) {
  const s = String(testo ?? ''), n = (s.includes('.') ? s.replace(/,/g, ' ') : s.replace(/,(?=\d)/g, '.')).match(/\d+(?:\.\d+)?/g)?.length;
  return n === 6 ? 1 : n === 4 ? 2 : 0;
}
/** Forma salvata: resta nel formato scritto dall'operatore, con precisione di pochi centimetri. */
export function salvabile(testo?: string | null): string | null {
  const p = leggiCoordinate(testo), f = formatoDi(testo);
  return p && (f ? formati(p)[f] : `${p.lat.toFixed(7)}, ${p.lon.toFixed(7)}`);
}
export const FORMATI = [['Gradi decimali', '45.07030° N, 7.68690° E'], ['Gradi, primi e secondi', '45° 04\' 13.080" N, 7° 41\' 12.840" E'], ['Gradi e primi decimali', '45° 04.21800\' N, 7° 41.21400\' E']] as const;
/** Il punto nei tre formati. Si arrotonda sull'unita' piu' piccola, cosi' non escono mai 60 secondi. */
export function formati(p: Punto): string[] {
  const due = (n: number, d = 0) => n.toFixed(d).padStart(d ? d + 3 : 2, '0');
  const dms = (g: number) => { const m = Math.round(g * 3600000); return `${Math.floor(m / 3600000)}° ${due(Math.floor(m / 60000) % 60)}' ${due((m % 60000) / 1000, 3)}"`; };
  const dm = (g: number) => { const m = Math.round(g * 6000000); return `${Math.floor(m / 6000000)}° ${due((m % 6000000) / 100000, 5)}'`; };
  return [(g: number) => `${g.toFixed(5)}°`, dms, dm].map(f => `${f(p.lat)} N, ${f(p.lon)} E`);
}
