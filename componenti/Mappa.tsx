'use client';
import { useEffect, useRef } from 'react';
import type { LayerGroup, Map as Cartina } from 'leaflet';
import 'leaflet/dist/leaflet.css';

export type Punto = { id: string; nome: string; squadra: string; lat: number; lon: number; vecchia: boolean };

export default function Mappa({ punti, centro }: { punti: Punto[]; centro: [number, number] | null }) {
  const dove = useRef<HTMLDivElement>(null);
  const stato = useRef<{ mappa: Cartina; strato: LayerGroup; inquadrata: boolean } | null>(null);
  useEffect(() => {
    let via = false;
    import('leaflet').then(L => {
      if (via || !dove.current) return;
      if (!stato.current) {
        const mappa = L.map(dove.current).setView(centro ?? [45.07, 7.69], centro ? 13 : 9);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(mappa);
        stato.current = { mappa, strato: L.layerGroup().addTo(mappa), inquadrata: false };
      }
      const s = stato.current;
      s.strato.clearLayers();
      for (const p of punti) {
        const testo = document.createElement('span');
        testo.textContent = p.squadra ? `${p.nome} · ${p.squadra}` : p.nome;
        L.circleMarker([p.lat, p.lon], { radius: 9, color: '#fff', weight: 2, fillColor: p.vecchia ? '#8a9095' : '#c8202c', fillOpacity: 1 }).bindTooltip(testo, { permanent: true, direction: 'top' }).addTo(s.strato);
      }
      // Si inquadra una volta sola: gli aggiornamenti non spostano la vista scelta dall'operatore.
      if (!s.inquadrata && punti.length) { s.mappa.fitBounds(punti.map(p => [p.lat, p.lon] as [number, number]), { maxZoom: 15, padding: [40, 40] }); s.inquadrata = true; }
    });
    return () => { via = true; };
  }, [punti, centro]);
  useEffect(() => () => { stato.current?.mappa.remove(); stato.current = null; }, []);
  return <div ref={dove} className="cartina" />;
}
