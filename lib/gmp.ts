import { convertitore } from './datum';

/** Lettura, nel browser, delle zone, linee e punti disegnati in un pacchetto Global Mapper (.gmp).
 *  Il formato non e' documentato: ricavato dai file del TAS (Global Mapper 23). Per questo le
 *  lunghezze calcolate si confrontano con quelle scritte da Global nel file. */
export type Disegno = { tipo: 'zona' | 'linea' | 'punto'; nome: string; stato: string; punti: [number, number][] };
export type Letto = { disegni: Disegno[]; incerti: string[]; datum: string; sistema: string };

const CHIAVI = /^(SUPERFICIE|PERIMETRO|LUNGHEZZA|NOTE|START_TIME|ELEVATION|DIREZIONE|NUMERO_BATTUTE|DATA_ORA|ENTE|CRITICITA'|Waypoint|Tracklog)$/;

export function leggiGmp(buffer: ArrayBuffer): Letto {
  const dati = new DataView(buffer), ottetti = new Uint8Array(buffer);
  let testo = '';
  for (let i = 0; i < ottetti.length; i += 32768) testo += String.fromCharCode(...ottetti.subarray(i, i + 32768));
  const fuso = Number(/Zone\s+(3[1-4])\n/.exec(testo)?.[1] ?? 32);
  // Vertici: coppie di numeri a 32 bit, una di seguito all'altra. Secondo la proiezione del progetto
  // sono metri UTM (est, nord) oppure gradi (longitudine, latitudine).
  let gradi = false, proiezione = 'UTM', datum = 'WGS84', estraneo = '', sistema = '';
  const coppia = (o: number): [number, number] | null => {
    if (o + 8 > dati.byteLength) return null;
    const x = dati.getFloat32(o, true), y = dati.getFloat32(o + 4, true);
    return (gradi ? x > 6 && x < 14 && y > 43 && y < 47.5 : x > 250000 && x < 750000 && y > 4850000 && y < 5250000) ? [x, y] : null;
  };
  const vertici = (da: number, minimo: number) => {
    for (let i = da; i < da + 600; i++) {
      const v: [number, number][] = [];
      for (let c = coppia(i), o = i; c; o += 8, c = coppia(o)) v.push(c);
      if (v.length >= minimo) return v;
    }
    return null;
  };
  const disegni: Disegno[] = [], incerti: string[] = [];
  const etichette = /\x00([^\x00]{1,200})\x00_(ZONA_[A-Z_]+|AREA_RICERCA|PERCORSO_[A-Z_]+|PUNTO_[A-Z_]+|SALVATAGGI|RITROVAMENTI|UPN|PUA|UCL|PCA)\x00/g;
  let prima = 0;
  for (let m = etichette.exec(testo); m; m = etichette.exec(testo)) {
    const [, ultimo, categoria] = m, qui = m.index;
    const intorno = testo.slice(Math.max(prima, qui - 1500), qui);
    prima = etichette.lastIndex;
    etichette.lastIndex--;
    // Proiezione e datum sono scritti nella descrizione che precede ogni disegno.
    proiezione = [...intorno.matchAll(/Projection +([^\n\x00]+)/g)].pop()?.[1].trim() ?? proiezione;
    datum = [...intorno.matchAll(/Datum +([^\n\x00]+)/g)].pop()?.[1].trim() ?? datum;
    gradi = proiezione === 'GEOGRAPHIC';
    // I tracciati registrati dai GPS non sono disegni.
    if (ultimo === 'START_TIME') continue;
    const sigla = /^(UPN|PUA|UCL|PCA)$/.test(categoria);
    const tipo = sigla || categoria.startsWith('PUNTO') || categoria === 'SALVATAGGI' || categoria === 'RITROVAMENTI' ? 'punto' as const : categoria.startsWith('PERCORSO') ? 'linea' as const : 'zona' as const;
    sistema = `${datum}, ${gradi ? 'coordinate geografiche' : `UTM fuso ${fuso}`}`;
    let v = vertici(prima, tipo === 'punto' ? 1 : tipo === 'linea' ? 2 : 4);
    if (!v) continue;
    // Se datum o proiezione non si conoscono le zone finirebbero spostate: non si mostrano.
    const converti = convertitore(datum, proiezione, fuso);
    if (!converti) { estraneo = `${datum}, proiezione ${proiezione}`; continue; }
    if (tipo === 'punto') v = [v[0]];
    else if (tipo === 'zona' && String(v[0]) !== String(v[v.length - 1]) && String(v[1]) === String(v[v.length - 1])) v = v.slice(1);
    // Il nome precede la descrizione della proiezione; in mancanza, quello accanto alla categoria.
    const scritto = [...intorno.matchAll(/\x00([^\x00]{1,60})\x00Projection /g)].pop()?.[1] ?? '';
    const grezzo = scritto && !CHIAVI.test(scritto) ? scritto : CHIAVI.test(ultimo) ? '' : ultimo;
    // PCA e UCL sono la stessa cosa.
    const nome = sigla ? (categoria === 'PCA' ? 'UCL' : categoria) : categoria === 'SALVATAGGI' || categoria === 'RITROVAMENTI' ? 'Ritrovamento' : new TextDecoder().decode(Uint8Array.from(grezzo, c => c.charCodeAt(0))).trim();
    if (tipo !== 'punto') {
      const misure = [...testo.slice(Math.max(0, qui - 160), qui).matchAll(/\x00([\d.]+) (k?m)(?=\x00)/g)].pop();
      const attesa = misure ? Number(misure[1]) * (misure[2] === 'km' ? 1000 : 1) : 0;
      const lunga = v.slice(1).reduce((t, p, i) => t + Math.hypot((p[0] - v![i][0]) * (gradi ? 111320 * Math.cos(p[1] * Math.PI / 180) : 1), (p[1] - v![i][1]) * (gradi ? 111132 : 1)), 0);
      if (attesa && Math.abs(lunga - attesa) / attesa > 0.02) incerti.push(nome || categoria);
    }
    disegni.push({ tipo, nome, stato: categoria.replace(/^(ZONA|PERCORSO|PUNTO)_/, '').replace(/_/g, ' ').toLowerCase(), punti: v.map(([x, y]) => converti(x, y)) });
  }
  return estraneo ? { disegni: [], incerti, datum: estraneo, sistema } : { disegni, incerti, datum: '', sistema };
}
