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
    // Sirena che sale: tre salite da 500 a 1300 Hz, ripetute ogni tre secondi.
    let audio: AudioContext | undefined;
    const suona = () => {
      // Il browser fa suonare solo dopo almeno un tocco sulla pagina.
      try {
        audio ??= new AudioContext();
        audio.resume();
        for (let i = 0; i < 3; i++) {
          const o = audio.createOscillator(), g = audio.createGain(), da = audio.currentTime + i * 0.7;
          o.type = 'triangle';
          o.frequency.setValueAtTime(500, da); o.frequency.linearRampToValueAtTime(1300, da + 0.65);
          g.gain.setValueAtTime(0, da); g.gain.linearRampToValueAtTime(0.5, da + 0.02);
          g.gain.setValueAtTime(0.5, da + 0.62); g.gain.linearRampToValueAtTime(0, da + 0.65);
          o.connect(g).connect(audio.destination); o.start(da); o.stop(da + 0.65);
        }
      } catch { /* senza audio resta il banner */ }
    };
    suona();
    const t = setInterval(suona, 3000);
    return () => { clearInterval(t); audio?.close(); };
  }, [aperti]);
  return (<><Aggiorna />{sos.map(s => <div key={s.id} className="sos solo-schermo" role="alert">
    <Link href={`/ricerca/${s.ricerca_id}/mappa`}>🆘 SOS {s.nominativo}{s.squadra && ` (${s.squadra})`}, ore {s.quando.slice(11)}: apri la mappa</Link>
    <Modulo azione={prendiSos} avviso="" conferma={`Prendere in carico l'SOS di ${s.nominativo}?`}><input type="hidden" name="id" value={s.id} /><button>Preso in carico</button></Modulo></div>)}</>);
}
