'use client';
import { useEffect, useRef, useState } from 'react';
import type { LayerGroup, Map as Cartina } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Riferimento } from '@/lib/riferimenti';
import type { Disegno } from '@/lib/gmp';

export type Punto = { id: string; nome: string; squadra: string; lat: number; lon: number; vecchia: boolean };
export type Segno = { id: number; tipo: string; titolo: string; lat: number; lon: number };
export type Percorso = { id: string; nome: string; tratti: [number, number, number][][] };

const COLORI = ['#1f6fd1', '#1f8a4c', '#8e44ad', '#d2691e', '#0f8b8d', '#b5367a', '#5d6d1e', '#3b3f98'];
const SEGNI: Record<string, string> = { SOS: '#ff0000', Reperto: '#ffb300', 'Punto di interesse': '#00a3e0' };

const NESSUNO: Riferimento[] = [];
const VUOTO: Disegno[] = [];
const SIGLE = ['UPN', 'PUA', 'UCL', 'PCA'];
const GRUPPI = [['zone', 'Zone'], ['area', 'Area di ricerca'], ['linee', 'Linee'], ['punti', 'Punti'], ['sigle', 'UPN · PUA · UCL']] as const;
const gruppo = (d: Disegno) => d.tipo === 'linea' ? 'linee' : d.tipo === 'zona' ? (d.stato === 'area ricerca' ? 'area' : 'zone') : SIGLE.includes(d.nome) ? 'sigle' : 'punti';
const TINTE: Record<string, string> = { 'da battere': '#c62828', 'in battuta': '#ef8f00', battuta: '#2e7d32' };
const RAGGIO = 1000;
// Furgone rosso dell'Unita' di Comando Locale, con la sigla sulla fiancata e il lampeggiante blu.
const FURGONE = '<svg viewBox="0 0 52 36" width="52" height="36"><path d="M2 9q0-3 3-3h31q2 0 3.5 2l7 9 3 2q1.500 1 1.500 3v7H2z" fill="#c01825" stroke="#fff" stroke-width="2"/><path d="M37 10l6 8h-8v-8z" fill="#cfe6ff"/><rect x="20" y="1" width="9" height="5" rx="2" fill="#1479ff" stroke="#fff"/><text x="17" y="22" font-size="12" font-weight="bold" font-family="Arial" fill="#fff" text-anchor="middle">UCL</text><g fill="#1c2126" stroke="#fff" stroke-width="2"><circle cx="13" cy="29" r="5"/><circle cx="40" cy="29" r="5"/></g></svg>';

export default function Mappa({ punti, segni, percorsi, centro, piccola, bassa, riferimenti = NESSUNO, disegni = VUOTO }: { punti: Punto[]; segni: Segno[]; percorsi: Percorso[]; centro: [number, number] | null; piccola?: boolean; bassa?: boolean; riferimenti?: Riferimento[]; disegni?: Disegno[] }) {
  const dove = useRef<HTMLDivElement>(null);
  const stato = useRef<{ mappa: Cartina; strato: LayerGroup; inquadrata: boolean } | null>(null);
  const [conTracce, setTracce] = useState(true);
  const [spenti, setSpenti] = useState<string[]>([]);
  // Cosa tenere spento si ricorda nel browser.
  useEffect(() => { try { setSpenti(JSON.parse(localStorage.getItem('mappa-spenti') ?? '[]')); } catch { /* resta tutto acceso */ } }, []);
  const commuta = (k: string) => setSpenti(x => { const y = x.includes(k) ? x.filter(v => v !== k) : [...x, k]; try { localStorage.setItem('mappa-spenti', JSON.stringify(y)); } catch { /* non si ricorda */ } return y; });
  useEffect(() => {
    let via = false;
    import('leaflet').then(L => {
      if (via || !dove.current) return;
      if (!stato.current) {
        // L'anteprima non si trascina: un tocco porta alla pagina Posizioni.
        const mappa = L.map(dove.current, piccola ? { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false } : {}).setView(centro ?? [45.07, 7.69], centro ? 13 : 9);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, maxZoom: 22, attribution: '© OpenStreetMap', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(mappa);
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
        if (gruppo(d) === 'sigle') {
          L.marker(d.punti[0], { icon: L.divIcon({ className: `riferimento ${d.nome.toLowerCase()}`, html: `<b>${SIGLE.includes(d.nome) ? d.nome : ''}</b>`, iconSize: [44, 30], iconAnchor: [22, 38] }), zIndexOffset: 900 }).bindTooltip(scritta(`${d.nome} (da Global)`), { direction: 'top', offset: [0, -36] }).addTo(s.strato);
          continue;
        }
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
      const visibili = spenti.includes('sigle') ? riferimenti.filter(x => x.sigla === 'RIT') : riferimenti;
      for (const p of visibili.filter(x => x.sigla === 'UPN' || x.sigla === 'PUA')) L.circle([p.lat, p.lon], { radius: RAGGIO, color: '#d10000', weight: 2, fillColor: '#d10000', fillOpacity: 0.12, interactive: false }).addTo(s.strato);
      // UPN e PUA hanno un segnaposto con la sigla, diverso dai punti dei soccorritori. L'HTML e' fisso.
      for (const p of visibili) L.marker([p.lat, p.lon], { icon: L.divIcon({ className: `riferimento ${p.sigla.toLowerCase()} ${p.codice === null || p.codice === undefined ? '' : `india${p.codice}`}`, html: p.sigla === 'UCL' ? FURGONE : `<b>${p.sigla}</b>`, ...(p.sigla === 'UCL' ? { iconSize: [52, 36] as [number, number], iconAnchor: [26, 34] as [number, number] } : { iconSize: [44, 30] as [number, number], iconAnchor: [22, 38] as [number, number] }) }), zIndexOffset: 1000 }).bindTooltip(scritta(p.nome), { direction: 'top', offset: [0, -36] }).addTo(s.strato);
      // Si inquadra una volta sola: gli aggiornamenti non spostano la vista scelta dall'operatore.
      // Gli estremi dei cerchi, perche' l'area di ricerca resti tutta nell'inquadratura.
      const bordi = riferimenti.flatMap(p => { if (p.sigla === 'RIT' || p.sigla === 'UCL') return [p]; const a = RAGGIO / 111320, b = a / Math.cos(p.lat * Math.PI / 180); return [{ lat: p.lat - a, lon: p.lon - b }, { lat: p.lat + a, lon: p.lon + b }]; });
      const tutti = [...[...punti, ...segni, ...bordi].map(p => [p.lat, p.lon] as [number, number]), ...disegni.filter(d => d.tipo !== 'punto').flatMap(d => d.punti)];
      if (piccola) s.mappa.invalidateSize();
      if ((piccola || !s.inquadrata) && tutti.length) { s.mappa.fitBounds(tutti, { maxZoom: 15, padding: [40, 40] }); s.inquadrata = true; }
    });
    return () => { via = true; };
  }, [punti, segni, percorsi, centro, conTracce, spenti, piccola, riferimenti, disegni]);
  useEffect(() => () => { stato.current?.mappa.remove(); stato.current = null; }, []);
  if (piccola) return <div ref={dove} className="cartina-piccola" />;
  return (<>
    {percorsi.length > 0 && <label className="mostra-tracce"><input type="checkbox" checked={conTracce} onChange={e => setTracce(e.target.checked)} /> Mostra i percorsi</label>}
    {(disegni.length > 0 || riferimenti.length > 0) && <div className="strati" role="group" aria-label="Cosa mostrare sulla mappa">
      {GRUPPI.filter(([k]) => disegni.some(d => gruppo(d) === k) || (k === 'sigle' && riferimenti.length > 0)).map(([k, nome]) =>
        <button type="button" key={k} aria-pressed={!spenti.includes(k)} onClick={() => commuta(k)}>{nome}</button>)}
      {disegni.some(d => d.tipo === 'zona') && <span className="legenda-zone"><i className="rossa" />da battere <i className="arancio" />in battuta <i className="verde" />battuta</span>}</div>}
    <div ref={dove} className={bassa ? 'cartina bassa' : 'cartina'} /></>);
}
