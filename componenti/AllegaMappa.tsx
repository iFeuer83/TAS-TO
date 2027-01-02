'use client';
import { useEffect, useState } from 'react';
import type { Disegno } from '@/lib/gmp';
import type { Riferimento } from '@/lib/riferimenti';

/* Immagine della mappa da mandare al gruppo, disegnata nel browser.
   Solo zone, linee, area di ricerca e punti fissi: nessuna posizione e nessun nome dei soccorritori. */
export type DatiFoto = { disegni: Disegno[]; riferimenti: Riferimento[]; centro: [number, number] | null; quando: string };

const SFONDI = {
  sentieri: ['Sentieri e rilievo', 'https://tile.opentopomap.org/{z}/{x}/{y}.png', 17, '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)'],
  stradale: ['Stradale', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', 19, '© OpenStreetMap'],
  satellite: ['Satellite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 18, 'Immagini © Esri, Maxar, Earthstar Geographics, GIS User Community']
} as const;
type Sfondo = keyof typeof SFONDI;
// Ritocco dell'inquadratura automatica: livelli di zoom in piu' o in meno e spostamento in frazioni del mondo.
type Vista = { dz: number; ox: number; oy: number };
const TUTTO: Vista = { dz: 0, ox: 0, oy: 0 };
const TINTE: Record<string, string> = { 'da battere': '#c62828', 'in battuta': '#ef8f00', battuta: '#2e7d32' };
const L = 1280, A = 960, ROSSO = '#d10000';

const carica = (src: string) => new Promise<HTMLImageElement | null>(ok => {
  const i = new Image();
  i.crossOrigin = 'anonymous'; i.referrerPolicy = 'strict-origin-when-cross-origin';
  i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src;
  setTimeout(() => ok(null), 12000);
});
// Proiezione delle mappe sul web (Mercatore), in frazioni del mondo.
const inX = (lon: number) => (lon + 180) / 360;
const inY = (lat: number) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2;

/** I punti fissi: quelli di Global hanno la precedenza su quelli scritti nel gestionale. */
function fissi(d: DatiFoto) {
  const daGlobal = d.disegni.filter(x => x.tipo === 'punto' && ['UPN', 'PUA', 'UCL', 'PCA'].includes(x.nome))
    .map(x => ({ sigla: x.nome === 'PCA' ? 'UCL' : x.nome, lat: x.punti[0][0], lon: x.punti[0][1] }));
  return [...daGlobal, ...d.riferimenti.filter(r => !daGlobal.some(g => g.sigla === r.sigla))];
}

async function disegna(d: DatiFoto, sfondo: Sfondo, vista: Vista) {
  const [, url, massimo, fonte] = SFONDI[sfondo];
  const punti = fissi(d), forme = d.disegni.filter(x => x.tipo !== 'punto');
  // Con le zone disegnate, un punto a oltre 5 km resta fuori: altrimenti le zone diventano illeggibili.
  const zone = forme.flatMap(x => x.punti);
  const vicino = (p: { lat: number; lon: number }) => !zone.length || zone.some(([lat, lon]) => Math.hypot(lat - p.lat, (lon - p.lon) * Math.cos(lat * Math.PI / 180)) < 0.045);
  const fuori = punti.filter(p => !vicino(p)).map(p => p.sigla);
  const inquadra: [number, number][] = [...zone, ...punti.filter(vicino).map(p => [p.lat, p.lon] as [number, number])];
  // Senza zone si inquadra tutto il cerchio di 1 km: con il solo punto l'immagine ci starebbe dentro e il bordo non si vedrebbe.
  if (!zone.length) for (const p of punti.filter(p => p.sigla === 'UPN' || p.sigla === 'PUA')) {
    const dLat = 1000 / 111320, dLon = dLat / Math.cos(p.lat * Math.PI / 180);
    inquadra.push([p.lat - dLat, p.lon - dLon], [p.lat + dLat, p.lon + dLon]);
  }
  if (!inquadra.length && d.centro) inquadra.push(d.centro);
  if (!inquadra.length) return null;
  const xs = inquadra.map(p => inX(p[1])), ys = inquadra.map(p => inY(p[0]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const auto = Math.max(5, Math.min(16.5, Math.log2((L - 120) / 256 / (x1 - x0 || 1e-9)), Math.log2((A - 160) / 256 / (y1 - y0 || 1e-9))));
  const z = Math.max(5, Math.min(18, auto + vista.dz));
  const mondo = 256 * 2 ** z, sx = ((x0 + x1) / 2 + vista.ox) * mondo - L / 2, sy = ((y0 + y1) / 2 + vista.oy) * mondo - A / 2;
  const qui = (lat: number, lon: number) => [inX(lon) * mondo - sx, inY(lat) * mondo - sy] as const;

  const tela = document.createElement('canvas');
  tela.width = L; tela.height = A;
  const c = tela.getContext('2d')!;
  c.fillStyle = '#e8eee4'; c.fillRect(0, 0, L, A);
  const tz = Math.min(massimo, Math.round(z)), lato = 256 * 2 ** (z - tz);
  const pezzi: Promise<boolean>[] = [];
  for (let x = Math.floor(sx / lato); x * lato < sx + L; x++) for (let y = Math.floor(sy / lato); y * lato < sy + A; y++)
    pezzi.push(carica(url.replace('{z}', String(tz)).replace('{x}', String(x)).replace('{y}', String(y)))
      .then(i => { if (i) c.drawImage(i, x * lato - sx, y * lato - sy, lato + 0.5, lato + 0.5); return !!i; }));
  const mancanti = (await Promise.all(pezzi)).filter(ok => !ok).length;

  const traccia = (v: [number, number][]) => { c.beginPath(); v.forEach((p, i) => { const [x, y] = qui(...p); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); };
  for (const f of forme) {
    const colore = TINTE[f.stato] ?? '#1f4e9c', area = f.stato === 'area ricerca';
    traccia(f.punti);
    if (f.tipo === 'zona' && !area) { c.globalAlpha = 0.22; c.fillStyle = colore; c.fill(); c.globalAlpha = 1; }
    c.setLineDash(area || f.tipo === 'linea' ? [14, 10] : []);
    c.strokeStyle = colore; c.lineWidth = f.tipo === 'linea' ? 5 : 3; c.stroke(); c.setLineDash([]);
  }
  // Cerchio di 1 km attorno a UPN e PUA.
  for (const p of punti.filter(p => p.sigla === 'UPN' || p.sigla === 'PUA')) {
    const [x, y] = qui(p.lat, p.lon), r = 1000 / (40075016 * Math.cos(p.lat * Math.PI / 180)) * mondo;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.globalAlpha = 0.08; c.fillStyle = ROSSO; c.fill(); c.globalAlpha = 1; c.strokeStyle = ROSSO; c.lineWidth = 2; c.stroke();
  }
  const scritta = (t: string, x: number, y: number, px: number) => {
    c.font = `bold ${px}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.strokeText(t, x, y); c.fillStyle = '#1c2126'; c.fillText(t, x, y);
  };
  for (const f of forme) if (f.tipo === 'zona' && f.stato !== 'area ricerca' && f.nome) {
    const p = f.punti.map(v => qui(...v));
    scritta(f.nome, p.reduce((s, v) => s + v[0], 0) / p.length, p.reduce((s, v) => s + v[1], 0) / p.length, 19);
  }
  // Se due cartellini si coprono (es. PUA accanto a UCL), il secondo sale con un'asta più lunga.
  const presi: [number, number][] = [];
  for (const p of punti.filter(vicino)) {
    const [x, y] = qui(p.lat, p.lon);
    let su = 0;
    while (presi.some(([px, py]) => Math.abs(px - x) < 66 && Math.abs(py - (y - su)) < 34)) su += 36;
    presi.push([x, y - su]);
    if (su) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - su - 16); c.strokeStyle = ROSSO; c.lineWidth = 3; c.stroke(); }
    c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = '#1c2126'; c.fill();
    c.fillStyle = ROSSO; c.strokeStyle = '#fff'; c.lineWidth = 3;
    if (!su) { c.beginPath(); c.moveTo(x, y); c.lineTo(x - 10, y - 18); c.lineTo(x + 10, y - 18); c.closePath(); c.fill(); }
    c.beginPath(); c.roundRect(x - 31, y - 46 - su, 62, 30, 6); c.stroke(); c.fill();
    c.font = 'bold 18px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(p.sigla, x, y - 30 - su);
  }
  // Fascia in basso: legenda, ora e fonte dello sfondo.
  c.fillStyle = 'rgba(255,255,255,.93)'; c.fillRect(0, A - 66, L, 66);
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = 'bold 19px Arial, sans-serif';
  let x = 16;
  for (const [nome, colore] of Object.entries(TINTE)) { c.fillStyle = colore; c.fillRect(x, A - 52, 18, 18); c.fillStyle = '#1c2126'; c.fillText(nome, x + 24, A - 42); x += 44 + c.measureText(nome).width; }
  c.textAlign = 'right'; c.fillText(`Situazione del ${d.quando}`, L - 16, A - 42);
  c.font = '14px Arial, sans-serif'; c.fillStyle = '#555'; c.fillText(fonte, L - 16, A - 16);
  let qualita = 0.82, foto = tela.toDataURL('image/jpeg', qualita);
  while (foto.length > 900000 && qualita > 0.4) foto = tela.toDataURL('image/jpeg', qualita -= 0.1);
  return { foto, mancanti, fuori, mondo };
}

export default function AllegaMappa({ dati, pronta }: { dati: DatiFoto; pronta: (ok: boolean) => void }) {
  const [si, setSi] = useState(false);
  const [sfondo, setSfondo] = useState<Sfondo>('sentieri');
  const [esito, setEsito] = useState<{ foto: string; mancanti: number; fuori: string[]; mondo: number } | null | undefined>();
  const [vista, setVista] = useState<Vista>(TUTTO);
  const [presa, setPresa] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const chiave = JSON.stringify(dati);
  const zoom = (passo: number) => setVista(v => ({ ...v, dz: Math.max(-4, Math.min(4, v.dz + passo)) }));
  // Sposta di tanti pixel dell'immagine (1280 x 960).
  const sposta = (x: number, y: number) => { if (esito) setVista(v => ({ ...v, ox: v.ox + x / esito.mondo, oy: v.oy + y / esito.mondo })); };
  const molla = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!presa) return;
    const k = L / e.currentTarget.clientWidth, x = e.clientX - presa.x, y = e.clientY - presa.y;
    setPresa(null);
    if (Math.hypot(x, y) > 4) sposta(-x * k, -y * k);
  };
  useEffect(() => {
    let via = false;
    if (!si) { setEsito(undefined); pronta(true); return; }
    pronta(false);
    disegna(JSON.parse(chiave), sfondo, vista).catch(() => null).then(r => { if (!via) { setEsito(r); pronta(!!r); } });
    return () => { via = true; };
  }, [si, sfondo, vista, chiave, pronta]);
  return <div className="allega">
    <label className="spunta"><input type="checkbox" checked={si} onChange={e => setSi(e.target.checked)} /> Allega la mappa</label>
    {si && <>
      <p className="scelta-sfondo">{(Object.keys(SFONDI) as Sfondo[]).map(k => <button type="button" key={k} aria-pressed={sfondo === k} onClick={() => setSfondo(k)}>{SFONDI[k][0]}</button>)}</p>
      {esito === undefined && <p className="nota">Preparo l&apos;immagine…</p>}
      {esito === null && <p className="avviso">Immagine non disponibile: mancano zone e punti, oppure lo sfondo ha rifiutato il collegamento. Togli la spunta per inviare solo il testo.</p>}
      {esito && <>{esito.mancanti > 0 && <p className="avviso">Lo sfondo non si è caricato del tutto: controlla l&apos;anteprima o cambia sfondo.</p>}
        {esito.fuori.length > 0 && <p className="avviso">Fuori dall&apos;immagine perché a oltre 5 km dalle zone: {esito.fuori.join(', ')}. Controlla le coordinate.</p>}
        <p className="scelta-sfondo"><button type="button" onClick={() => zoom(0.5)} aria-label="Ingrandisci">＋ Zoom</button><button type="button" onClick={() => zoom(-0.5)} aria-label="Rimpicciolisci">－ Zoom</button><button type="button" onClick={() => sposta(-240, 0)} aria-label="Sposta a ovest">←</button><button type="button" onClick={() => sposta(240, 0)} aria-label="Sposta a est">→</button><button type="button" onClick={() => sposta(0, -180)} aria-label="Sposta a nord">↑</button><button type="button" onClick={() => sposta(0, 180)} aria-label="Sposta a sud">↓</button><button type="button" onClick={() => setVista(TUTTO)}>Inquadra tutto</button></p>
        <p className="nota">Puoi anche trascinare l&apos;immagine. Nel gruppo arriva esattamente quello che vedi.</p>
        <img src={esito.foto} alt="Anteprima della mappa da inviare" draggable={false} style={{ touchAction: 'none', cursor: presa ? 'grabbing' : 'grab', translate: presa ? `${presa.dx}px ${presa.dy}px` : undefined }}
          onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); setPresa({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 }); }}
          onPointerMove={e => { if (presa) setPresa({ ...presa, dx: e.clientX - presa.x, dy: e.clientY - presa.y }); }}
          onPointerUp={molla} onPointerCancel={() => setPresa(null)} /><input type="hidden" name="mappa" value={esito.foto} /></>}
    </>}
  </div>;
}
