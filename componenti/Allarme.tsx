'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { prendiSos } from '@/app/posizioni';
import Aggiorna from './Aggiorna';
import Modulo from './Modulo';

export type Sos = { id: number; ricerca_id: number; tipo: string; nominativo: string; squadra: string | null; quando: string; foto: string | null };

/** Un solo "din-don" per ogni novita': reperto, punto di interesse o foto aggiunta. */
function avvisa(chiavi: string[]) {
  let sentite: string[] = [];
  try { sentite = JSON.parse(localStorage.getItem('reperti-sentiti') ?? '[]'); } catch { /* senza memoria suona di nuovo */ }
  if (!chiavi.some(k => !sentite.includes(k))) return;
  try { localStorage.setItem('reperti-sentiti', JSON.stringify([...new Set([...sentite, ...chiavi])].slice(-200))); } catch { /* idem */ }
  try {
    const audio = new AudioContext();
    [880, 660].forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), da = audio.currentTime + i * 0.3;
      o.frequency.value = hz; g.gain.setValueAtTime(0.5, da); g.gain.exponentialRampToValueAtTime(0.01, da + 0.55);
      o.connect(g).connect(audio.destination); o.start(da); o.stop(da + 0.55);
    });
    setTimeout(() => audio.close(), 1500);
  } catch { /* senza audio resta il banner */ }
}

/** Banner degli SOS (suono ripetuto) e di reperti e punti non ancora visti (suono singolo). */
export default function Allarme({ sos: tutte }: { sos: Sos[] }) {
  const sos = tutte.filter(s => s.tipo === 'SOS'), altre = tutte.filter(s => s.tipo !== 'SOS');
  const aperti = sos.length;
  const chiavi = altre.map(s => `${s.id}:${s.foto?.split(' ').length ?? 0}`).join(',');
  useEffect(() => { if (chiavi) avvisa(chiavi.split(',')); }, [chiavi]);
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
    <Modulo azione={prendiSos} avviso="" conferma={`Prendere in carico l'SOS di ${s.nominativo}?`}><input type="hidden" name="id" value={s.id} /><button>Preso in carico</button></Modulo></div>)}
    {altre.map(s => <div key={s.id} className="nuovo-reperto solo-schermo" role="status">
      <Link href={`/ricerca/${s.ricerca_id}/mappa#segnalazioni`}>{s.foto ? '📷' : '🔎'} {s.tipo}{s.foto && ' con foto'} da {s.nominativo}{s.squadra && ` (${s.squadra})`}, ore {s.quando.slice(11)}: apri</Link>
      <Modulo azione={prendiSos} avviso=""><input type="hidden" name="id" value={s.id} /><button>Visto</button></Modulo></div>)}</>);
}
