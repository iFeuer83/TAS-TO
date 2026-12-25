'use client';
import { useEffect, useState } from 'react';
import { avvisi, avvisoBuio, cielo, daOra, luce, previsioni, type Luogo, type Ora } from '@/lib/meteo';
import { adesso as leggiOra } from '@/lib/tempo';
import Icona from './Icona';

function usaMeteo({ lat, lon }: Luogo) {
  const [ore, setOre] = useState<Ora[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [adesso, setAdesso] = useState('');
  useEffect(() => {
    let vivo = true;
    const carica = () => { setAdesso(leggiOra()); previsioni({ lat, lon }).then(o => { if (vivo) { setOre(o); setErrore(false); } }, () => { if (vivo) setErrore(true); }); };
    carica();
    const t = setInterval(carica, 60000);
    return () => { vivo = false; clearInterval(t); };
  }, [lat, lon]);
  return { ore, errore, adesso };
}

/** Riquadro nella testata: tempo attuale, criticita', alba e tramonto. */
export function MeteoTestata({ luogo, fuori }: { luogo: Luogo; fuori: number }) {
  const { ore, errore, adesso } = usaMeteo(luogo);
  if (!adesso) return null;
  const ora = ore ? daOra(ore, adesso)[0] : undefined, l = luce(adesso.slice(0, 10), luogo), buio = avvisoBuio(adesso, luogo, fuori);
  const lista = [...(buio ? [buio] : []), ...(ore ? avvisi(ore, adesso) : [])], forte = lista.some(a => a.forte);
  return <div className="meteo-testata" title={`Prima luce ${l.primaLuce}, ultima luce ${l.ultimaLuce}`}>
    {ora ? <span className="tempo"><Icona di={cielo(ora.codice)[0]} lato={36} /><strong>{Math.round(ora.temp)}°</strong><span className="nascosto">{cielo(ora.codice)[1]}</span></span> : <span className="tempo assente">{errore || ore ? 'Meteo n.d.' : '…'}</span>}
    {lista.length > 0 && <span className={`allarme ${forte ? 'pulsa' : ''}`}><Icona di="attenzione" lato={26} />{lista.length === 1 ? '1 avviso' : `${lista.length} avvisi`}</span>}
    <span className="alba"><Icona di="alba" lato={24} /><span className="nascosto">Alba</span>{l.alba}</span>
    <span className="tramonto"><Icona di="tramonto" lato={24} /><span className="nascosto">Tramonto</span>{l.tramonto}</span></div>;
}

/** Striscia sotto la testata, visibile in tutte le schede della ricerca. */
export function AvvisiMeteo({ luogo, fuori }: { luogo: Luogo; fuori: number }) {
  const { ore, errore, adesso } = usaMeteo(luogo);
  if (!adesso) return null;
  const buio = avvisoBuio(adesso, luogo, fuori), lista = [...(buio ? [buio] : []), ...(ore ? avvisi(ore, adesso) : [])];
  const muto = errore || (ore && !daOra(ore, adesso).length);
  if (!lista.length && !muto) return null;
  return <div className={`meteo-avvisi solo-schermo ${lista.some(a => a.forte) ? 'forte' : ''}`} role="status">
    {lista.map(a => <span key={a.titolo} className={a.forte ? 'forte' : ''}><Icona di={a.icona} lato={30} /><span><strong>{a.titolo}</strong> {a.testo}</span></span>)}
    {muto && <span>Previsioni meteo non disponibili: gli avvisi di pioggia, vento e temperatura sono fermi.</span>}</div>;
}
