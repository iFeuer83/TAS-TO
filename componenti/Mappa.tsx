'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LayerGroup, Map as Cartina } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { RIFERIMENTI, type Riferimento } from '@/lib/riferimenti';
import type { Disegno } from '@/lib/gmp';

export type Punto = { id: string; nome: string; squadra: string; lat: number; lon: number; vecchia: boolean };
export type Segno = { id: number; tipo: string; titolo: string; lat: number; lon: number };
export type Percorso = { id: string; nome: string; tratti: [number, number, number][][] };

const COLORI = ['#1f6fd1', '#1f8a4c', '#8e44ad', '#d2691e', '#0f8b8d', '#b5367a', '#5d6d1e', '#3b3f98'];
const SEGNI: Record<string, string> = { SOS: '#ff0000', Reperto: '#ffb300', 'Punto di interesse': '#00a3e0' };

const NESSUNO: Riferimento[] = [];
// UPN e PUA: segnaposto con l'omino e il punto interrogativo, la sigla sotto. La punta e' il luogo esatto.
const omino = (sigla: string) => `<svg viewBox="0 0 80 94" width="52" height="61"><path d="M40 76C30 60 12 47 12 31a28 28 0 0 1 56 0c0 16-18 29-28 45z" fill="#d10000" stroke="#fff" stroke-width="3"/><circle cx="40" cy="31" r="21" fill="#fff"/><g transform="translate(24 14) scale(.9)" stroke="#1c2126" stroke-linecap="round"><circle cx="12" cy="6" r="5" fill="#1c2126" stroke="none"/><path d="M12 13v13M12 16L4 23M12 16l8 7M12 25L6 37M12 25l6 12" fill="none" stroke-width="4.5"/></g><text x="52" y="32" font-family="Arial" font-weight="900" font-size="24" fill="#d10000" text-anchor="middle">?</text><rect x="18" y="76" width="44" height="17" rx="4" fill="#d10000" stroke="#fff" stroke-width="2"/><text x="40" y="89" font-family="Arial" font-weight="bold" font-size="13" fill="#fff" text-anchor="middle">${sigla}</text></svg>`;
const VUOTO: Disegno[] = [];
const SIGLE = ['UPN', 'PUA', 'UCL', 'PCA'];
const GRUPPI = [['zone', 'Zone'], ['area', 'Area di ricerca'], ['linee', 'Linee'], ['punti', 'Punti'], ['sigle', 'UPN · PUA · UCL']] as const;
const gruppo = (d: Disegno) => d.tipo === 'linea' ? 'linee' : d.tipo === 'zona' ? (d.stato === 'area ricerca' ? 'area' : 'zone') : SIGLE.includes(d.nome) ? 'sigle' : 'punti';
const TINTE: Record<string, string> = { 'da battere': '#c62828', 'in battuta': '#ef8f00', battuta: '#2e7d32' };
const RAGGIO = 1000;
// Sfondi tra cui scegliere. Oltre il livello massimo di ciascuno le immagini si ingrandiscono.
const SFONDI = [
  ['Stradale', 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', 19, '© OpenStreetMap'],
  ['Satellite', 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', 18, 'Immagini © Esri, Maxar, Earthstar Geographics, GIS User Community'],
  ['Sentieri e rilievo', 'https://tile.opentopomap.org/{z}/{x}/{y}.png', 17, '© OpenStreetMap, SRTM · © OpenTopoMap (CC-BY-SA)']
] as const;
// Furgone rosso dell'Unita' di Comando Locale, con la sigla sulla fiancata e il lampeggiante blu.
const FURGONE = '<svg viewBox="0 0 52 36" width="52" height="36"><path d="M2 9q0-3 3-3h31q2 0 3.5 2l7 9 3 2q1.500 1 1.500 3v7H2z" fill="#c01825" stroke="#fff" stroke-width="2"/><path d="M37 10l6 8h-8v-8z" fill="#cfe6ff"/><rect x="20" y="1" width="9" height="5" rx="2" fill="#1479ff" stroke="#fff"/><text x="17" y="22" font-size="12" font-weight="bold" font-family="Arial" fill="#fff" text-anchor="middle">UCL</text><g fill="#1c2126" stroke="#fff" stroke-width="2"><circle cx="13" cy="29" r="5"/><circle cx="40" cy="29" r="5"/></g></svg>';

export default function Mappa({ punti, segni, percorsi, centro, piccola, bassa, foglio, riferimenti = NESSUNO, disegni = VUOTO }: { punti: Punto[]; segni: Segno[]; percorsi: Percorso[]; centro: [number, number] | null; piccola?: boolean; bassa?: boolean; foglio?: boolean; riferimenti?: Riferimento[]; disegni?: Disegno[] }) {
  const dove = useRef<HTMLDivElement>(null);
  const stato = useRef<{ mappa: Cartina; strato: LayerGroup; inquadrata: boolean } | null>(null);
  const [conTracce, setTracce] = useState(true);
  const [spenti, setSpenti] = useState<string[]>([]);
  // Cosa tenere spento si ricorda nel browser.
  useEffect(() => { try { setSpenti(JSON.parse(localStorage.getItem('mappa-spenti') ?? '[]')); } catch { /* resta tutto acceso */ } }, []);
  const commuta = (k: string) => setSpenti(x => { const y = x.includes(k) ? x.filter(v => v !== k) : [...x, k]; try { localStorage.setItem('mappa-spenti', JSON.stringify(y)); } catch { /* non si ricorda */ } return y; });
  // UPN, PUA e UCL: se ci sono sia nel gestionale sia in Global se ne mostra uno solo, di norma quello di Global.
  const [fonte, setFonte] = useState<'global' | 'gestionale'>('global');
  useEffect(() => { try { if (localStorage.getItem('mappa-fonte') === 'gestionale') setFonte('gestionale'); } catch { /* resta Global */ } }, []);
  const scegli = (f: 'global' | 'gestionale') => { setFonte(f); try { localStorage.setItem('mappa-fonte', f); } catch { /* non si ricorda */ } };
  const { mostrati, doppi, lontani } = useMemo(() => {
    const daGlobal: Riferimento[] = disegni.filter(d => gruppo(d) === 'sigle').map(d => {
      const sigla = (d.nome === 'PCA' ? 'UCL' : d.nome) as Riferimento['sigla'];
      return { sigla, nome: `${RIFERIMENTI.find(x => x[1] === sigla)?.[2] ?? sigla} (da Global)`, lat: d.punti[0][0], lon: d.punti[0][1] };
    });
    const doppie = riferimenti.filter(r => daGlobal.some(g => g.sigla === r.sigla));
    const lontani = doppie.flatMap(r => {
      const m = Math.round(Math.min(...daGlobal.filter(g => g.sigla === r.sigla).map(g => Math.hypot((g.lat - r.lat) * 111132, (g.lon - r.lon) * 111320 * Math.cos(r.lat * Math.PI / 180)))));
      return m > 50 ? [`${r.sigla} diverso: gestionale e Global distano ${m} m`] : [];
    });
    const tengo = (sigla: string) => !doppie.some(r => r.sigla === sigla);
    return { doppi: doppie.length > 0, lontani, mostrati: fonte === 'global'
      ? [...daGlobal, ...riferimenti.filter(r => tengo(r.sigla))]
      : [...riferimenti, ...daGlobal.filter(g => tengo(g.sigla))] };
  }, [disegni, riferimenti, fonte]);
  useEffect(() => {
    let via = false;
    import('leaflet').then(L => {
      if (via || !dove.current) return;
      if (!stato.current) {
        // L'anteprima non si trascina: un tocco porta alla pagina Posizioni.
        const mappa = L.map(dove.current, piccola ? { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false } : { zoomSnap: 0.25, zoomDelta: 0.25, wheelPxPerZoomLevel: 240 }).setView(centro ?? [45.07, 7.69], centro ? 13 : 9);
        const sfondi = Object.fromEntries(SFONDI.map(([nome, url, max, fonte]) => [nome, L.tileLayer(url, { maxNativeZoom: max, maxZoom: 22, attribution: fonte, referrerPolicy: 'strict-origin-when-cross-origin' })]));
        // Lo sfondo scelto si ricorda nel browser.
        let ultimo: string | null = null;
        try { ultimo = localStorage.getItem('mappa-sfondo'); } catch { /* si parte dallo stradale */ }
        (sfondi[ultimo ?? ''] ?? sfondi.Stradale).addTo(mappa);
        if (!piccola) L.control.layers(sfondi, undefined, { collapsed: false }).addTo(mappa);
        mappa.on('baselayerchange', e => { try { localStorage.setItem('mappa-sfondo', (e as unknown as { name: string }).name); } catch { /* non si ricorda */ } });
        // I nomi delle zone compaiono solo da vicino, altrimenti si accavallano.
        const nomi = () => { mappa.getContainer().classList.toggle('senza-nomi', mappa.getZoom() < 14); };
        mappa.on('zoomend', nomi); nomi();
        stato.current = { mappa, strato: L.layerGroup().addTo(mappa), inquadrata: false };
      }
      const s = stato.current;
      s.strato.clearLayers();
      // I testi arrivano da fuori: si inseriscono come testo, mai come HTML.
      const scritta = (t: string) => { const e = document.createElement('span'); e.textContent = t; return e; };
      for (const d of disegni) {
        if (spenti.includes(gruppo(d))) continue;
        if (gruppo(d) === 'sigle') continue;
        const colore = TINTE[d.stato] ?? '#1f4e9c', nome = scritta(d.nome);
        const che = `${d.nome || (d.tipo === 'zona' ? 'Area' : d.tipo === 'linea' ? 'Linea' : 'Punto')} · ${d.stato}`;
        if (d.tipo === 'zona') {
          // L'area di ricerca complessiva e' solo un contorno.
          const area = d.stato === 'area ricerca';
          const forma = L.polygon(d.punti, { color: colore, weight: 2, fillOpacity: area ? 0 : 0.18, dashArray: area ? '8 6' : undefined, interactive: !area }).addTo(s.strato);
          if (!area && d.nome && !piccola) forma.bindTooltip(nome, { permanent: true, direction: 'center', className: 'nome-zona' });
        } else if (d.tipo === 'linea') L.polyline(d.punti, { color: colore, weight: 4, dashArray: '10 6' }).bindTooltip(scritta(che), { sticky: true }).addTo(s.strato);
        else L.circleMarker(d.punti[0], { radius: 6, color: '#1c2126', weight: 2, fillColor: '#fff', fillOpacity: 1 }).bindTooltip(scritta(che)).addTo(s.strato);
      }
      if (conTracce) percorsi.forEach((t, i) => t.tratti.forEach(tratto => L.polyline(tratto.map(([a, b]) => [a, b] as [number, number]), { color: COLORI[i % COLORI.length], weight: 3 }).bindTooltip(scritta(t.nome), { sticky: true }).addTo(s.strato)));
      for (const p of punti) L.circleMarker([p.lat, p.lon], { radius: 9, color: '#fff', weight: 2, fillColor: p.vecchia ? '#8a9095' : '#c8202c', fillOpacity: 1 }).bindTooltip(scritta(p.squadra ? `${p.nome} · ${p.squadra}` : p.nome), { permanent: true, direction: 'top' }).addTo(s.strato);
      for (const p of segni) L.circleMarker([p.lat, p.lon], { radius: p.tipo === 'SOS' ? 14 : 8, color: '#1c2126', weight: 3, fillColor: SEGNI[p.tipo], fillOpacity: 1 }).bindTooltip(scritta(p.titolo), { permanent: p.tipo === 'SOS', direction: 'bottom' }).addTo(s.strato);
      // Area di ricerca secondo le procedure: 1 km di raggio attorno a UPN e PUA.
      const visibili = spenti.includes('sigle') ? mostrati.filter(x => x.sigla === 'RIT') : mostrati;
      if (!spenti.includes('area')) for (const p of visibili.filter(x => x.sigla === 'UPN' || x.sigla === 'PUA')) L.circle([p.lat, p.lon], { radius: RAGGIO, color: '#d10000', weight: 2, fillColor: '#d10000', fillOpacity: 0.12, interactive: false }).addTo(s.strato);
      // UPN e PUA hanno un segnaposto con la sigla, diverso dai punti dei soccorritori. L'HTML e' fisso.
      for (const p of visibili) {
        const cercata = p.sigla === 'UPN' || p.sigla === 'PUA';
        const forma = cercata ? { html: omino(p.sigla), iconSize: [52, 61] as [number, number], iconAnchor: [26, 49] as [number, number] }
          : p.sigla === 'UCL' ? { html: FURGONE, iconSize: [52, 36] as [number, number], iconAnchor: [26, 34] as [number, number] }
            : { html: `<b>${p.sigla}</b>`, iconSize: [44, 30] as [number, number], iconAnchor: [22, 38] as [number, number] };
        L.marker([p.lat, p.lon], { icon: L.divIcon({ ...forma, className: `${cercata ? 'cercata' : 'riferimento'} ${p.sigla.toLowerCase()} ${p.codice === null || p.codice === undefined ? '' : `india${p.codice}`}` }), zIndexOffset: cercata ? 1100 : 1000 }).bindTooltip(scritta(p.nome), { direction: 'top', offset: [0, cercata ? -46 : -36] }).addTo(s.strato);
      }
      // Si inquadra una volta sola: gli aggiornamenti non spostano la vista scelta dall'operatore.
      // Gli estremi dei cerchi, perche' l'area di ricerca resti tutta nell'inquadratura.
      const bordi = mostrati.flatMap(p => { if (p.sigla === 'RIT' || p.sigla === 'UCL') return [p]; const a = RAGGIO / 111320, b = a / Math.cos(p.lat * Math.PI / 180); return [{ lat: p.lat - a, lon: p.lon - b }, { lat: p.lat + a, lon: p.lon + b }]; });
      const tutti = [...[...punti, ...segni, ...bordi].map(p => [p.lat, p.lon] as [number, number]), ...disegni.filter(d => d.tipo !== 'punto').flatMap(d => d.punti)];
      if (piccola) s.mappa.invalidateSize();
      if ((piccola || !s.inquadrata) && tutti.length) { s.mappa.fitBounds(tutti, { maxZoom: 15, padding: [40, 40] }); s.inquadrata = true; }
    });
    return () => { via = true; };
  }, [punti, segni, percorsi, centro, conTracce, spenti, piccola, mostrati, disegni]);
  useEffect(() => () => { stato.current?.mappa.remove(); stato.current = null; }, []);
  if (piccola) return <div ref={dove} className="cartina-piccola" />;
  return (<>
    {percorsi.length > 0 && <label className="mostra-tracce"><input type="checkbox" checked={conTracce} onChange={e => setTracce(e.target.checked)} /> Mostra i percorsi</label>}
    {(disegni.length > 0 || riferimenti.length > 0) && <div className="strati" role="group" aria-label="Cosa mostrare sulla mappa">
      {GRUPPI.filter(([k]) => disegni.some(d => gruppo(d) === k) || (k === 'sigle' && riferimenti.length > 0) || (k === 'area' && mostrati.some(p => p.sigla === 'UPN' || p.sigla === 'PUA'))).map(([k, nome]) =>
        <button type="button" key={k} aria-pressed={!spenti.includes(k)} onClick={() => commuta(k)}>{nome}</button>)}
      {doppi && <span className="fonte">UPN · PUA · UCL da: {(['global', 'gestionale'] as const).map(f => <button type="button" key={f} aria-pressed={fonte === f} onClick={() => scegli(f)}>{f === 'global' ? 'Global' : 'Gestionale'}</button>)}</span>}
      {disegni.some(d => d.tipo === 'zona') && <span className="legenda-zone"><i className="rossa" />da battere <i className="arancio" />in battuta <i className="verde" />battuta</span>}</div>}
    {lontani.map(t => <p key={t} className="avviso">{t}. Controlla quale è giusto.</p>)}
    <div ref={dove} className={foglio ? 'cartina foglio' : bassa ? 'cartina bassa' : 'cartina'} /></>);
}
