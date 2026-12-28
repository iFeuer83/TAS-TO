'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { prendiSos } from '@/app/posizioni';
import Aggiorna from './Aggiorna';
import Modulo from './Modulo';

export type Sos = { id: number; ricerca_id: number; nominativo: string; squadra: string | null; quando: string };

/** Banner degli SOS non ancora presi in carico, con un suono ripetuto. */
export default function Allarme({ sos }: { sos: Sos[] }) {
  const aperti = sos.length;
  useEffect(() => {
    if (!aperti) return;
    const suona = () => {
      // Il browser fa suonare solo dopo almeno un tocco sulla pagina.
      try {
        const a = new AudioContext(), o = a.createOscillator();
        o.frequency.value = 880; o.connect(a.destination); o.start(); o.stop(a.currentTime + 0.4); o.onended = () => { a.close(); };
      } catch { /* senza audio resta il banner */ }
    };
    suona();
    const t = setInterval(suona, 2000);
    return () => clearInterval(t);
  }, [aperti]);
  return (<><Aggiorna />{sos.map(s => <div key={s.id} className="sos solo-schermo" role="alert">
    <Link href={`/ricerca/${s.ricerca_id}/mappa`}>🆘 SOS {s.nominativo}{s.squadra && ` (${s.squadra})`}, ore {s.quando.slice(11)}: apri la mappa</Link>
    <Modulo azione={prendiSos} avviso="" conferma={`Prendere in carico l'SOS di ${s.nominativo}?`}><input type="hidden" name="id" value={s.id} /><button>Preso in carico</button></Modulo></div>)}</>);
}
