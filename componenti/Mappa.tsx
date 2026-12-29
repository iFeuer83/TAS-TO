'use client';
import { useEffect, useRef, useState } from 'react';
import type { LayerGroup, Map as Cartina } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Riferimento } from '@/lib/riferimenti';

export type Punto = { id: string; nome: string; squadra: string; lat: number; lon: number; vecchia: boolean };
export type Segno = { id: number; tipo: string; titolo: string; lat: number; lon: number };
export type Percorso = { id: string; nome: string; tratti: [number, number, number][][] };

const COLORI = ['#1f6fd1', '#1f8a4c', '#8e44ad', '#d2691e', '#0f8b8d', '#b5367a', '#5d6d1e', '#3b3f98'];
const SEGNI: Record<string, string> = { SOS: '#ff0000', Reperto: '#ffb300', 'Punto di interesse': '#00a3e0' };

const NESSUNO: Riferimento[] = [];
const RAGGIO = 1000;

export default function Mappa({ punti, segni, percorsi, centro, piccola, bassa, riferimenti = NESSUNO }: { punti: Punto[]; segni: Segno[]; percorsi: Percorso[]; centro: [number, number] | null; piccola?: boolean; bassa?: boolean; riferimenti?: Riferimento[] }) {
  const dove = useRef<HTMLDivElement>(null);
  const stato = useRef<{ mappa: Cartina; strato: LayerGroup; inquadrata: boolean } | null>(null);
  const [conTracce, setTracce] = useState(true);
  useEffect(() => {
    let via = false;
    import('leaflet').then(L => {
      if (via || !dove.current) return;
      if (!stato.current) {
        // L'anteprima non si trascina: un tocco porta alla pagina Posizioni.
        const mappa = L.map(dove.current, piccola ? { zoomControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, touchZoom: false, boxZoom: false, keyboard: false } : {}).setView(centro ?? [45.07, 7.69], centro ? 13 : 9);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxNativeZoom: 19, maxZoom: 22, attribution: '© OpenStreetMap', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(mappa);
        stato.current = { mappa, strato: L.layerGroup().addTo(mappa), inquadrata: false };
      }
      const s = stato.current;
      s.strato.clearLayers();
      // I testi arrivano da fuori: si inseriscono come testo, mai come HTML.
      const scritta = (t: string) => { const e = document.createElement('span'); e.textContent = t; return e; };
      if (conTracce) percorsi.forEach((t, i) => t.tratti.forEach(tratto => L.polyline(tratto.map(([a, b]) => [a, b] as [number, number]), { color: COLORI[i % COLORI.length], weight: 3 }).bindTooltip(scritta(t.nome), { sticky: true }).addTo(s.strato)));
      for (const p of punti) L.circleMarker([p.lat, p.lon], { radius: 9, color: '#fff', weight: 2, fillColor: p.vecchia ? '#8a9095' : '#c8202c', fillOpacity: 1 }).bindTooltip(scritta(p.squadra ? `${p.nome} · ${p.squadra}` : p.nome), { permanent: true, direction: 'top' }).addTo(s.strato);
      for (const p of segni) L.circleMarker([p.lat, p.lon], { radius: p.tipo === 'SOS' ? 14 : 8, color: '#1c2126', weight: 3, fillColor: SEGNI[p.tipo], fillOpacity: 1 }).bindTooltip(scritta(p.titolo), { permanent: p.tipo === 'SOS', direction: 'bottom' }).addTo(s.strato);
      // Area di ricerca secondo le procedure: 1 km di raggio attorno a UPN e PUA.
      for (const p of riferimenti.filter(x => x.sigla !== 'RIT')) L.circle([p.lat, p.lon], { radius: RAGGIO, color: '#d10000', weight: 2, fillColor: '#d10000', fillOpacity: 0.12, interactive: false }).addTo(s.strato);
      // UPN e PUA hanno un segnaposto con la sigla, diverso dai punti dei soccorritori. L'HTML e' fisso.
      for (const p of riferimenti) L.marker([p.lat, p.lon], { icon: L.divIcon({ className: `riferimento ${p.sigla.toLowerCase()} ${p.codice === null || p.codice === undefined ? '' : `india${p.codice}`}`, html: `<b>${p.sigla}</b>`, iconSize: [44, 30], iconAnchor: [22, 38] }), zIndexOffset: 1000 }).bindTooltip(scritta(p.nome), { direction: 'top', offset: [0, -36] }).addTo(s.strato);
      // Si inquadra una volta sola: gli aggiornamenti non spostano la vista scelta dall'operatore.
      // Gli estremi dei cerchi, perche' l'area di ricerca resti tutta nell'inquadratura.
      const bordi = riferimenti.flatMap(p => { if (p.sigla === 'RIT') return [p]; const a = RAGGIO / 111320, b = a / Math.cos(p.lat * Math.PI / 180); return [{ lat: p.lat - a, lon: p.lon - b }, { lat: p.lat + a, lon: p.lon + b }]; });
      const tutti = [...punti, ...segni, ...bordi].map(p => [p.lat, p.lon] as [number, number]);
      if (piccola) s.mappa.invalidateSize();
      if ((piccola || !s.inquadrata) && tutti.length) { s.mappa.fitBounds(tutti, { maxZoom: 15, padding: [40, 40] }); s.inquadrata = true; }
    });
    return () => { via = true; };
  }, [punti, segni, percorsi, centro, conTracce, piccola, riferimenti]);
  useEffect(() => () => { stato.current?.mappa.remove(); stato.current = null; }, []);
  if (piccola) return <div ref={dove} className="cartina-piccola" />;
  return (<>
    {percorsi.length > 0 && <label className="mostra-tracce"><input type="checkbox" checked={conTracce} onChange={e => setTracce(e.target.checked)} /> Mostra i percorsi</label>}
    <div ref={dove} className={bassa ? 'cartina bassa' : 'cartina'} /></>);
}
