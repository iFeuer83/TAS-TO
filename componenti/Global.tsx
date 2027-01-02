'use client';
import Link from 'next/link';
import { useEffect, useSyncExternalStore } from 'react';
import { collega, iscrivi, leggiStato, riattiva, riprendi, scollega } from './collegamento';

const SERVER = { ricerca: null, cartella: '', attivo: false, messaggio: '' };
const usa = () => {
  useEffect(() => { riprendi(); }, []);
  return useSyncExternalStore(iscrivi, leggiStato, () => SERVER);
};

/** In testata: riprende il collegamento su ogni pagina e avvisa se va riattivato. */
export function GlobalInTestata() {
  const s = usa();
  if (!s.ricerca) return null;
  return <p className="global-barra solo-schermo">{s.attivo ? <><Link href={`/ricerca/${s.ricerca}#global`}>🗺️ Global collegato ({s.cartella})</Link> · lasciare aperta questa scheda</>
    : <><strong>Global: collegamento in pausa</strong> <button type="button" onClick={riattiva}>Riattiva</button></>}</p>;
}

/** Riquadro accanto alle mappe. */
export default function Global({ ricerca, aperta, dati, soloStato }: { soloStato?: boolean; ricerca: number; aperta: boolean; dati: { file: string; salvato: string; visto: string; fermo: boolean; sistema: string | null } | null }) {
  const s = usa(), mio = s.ricerca === ricerca;
  if (!aperta && !dati) return null;
  return (<div id="global" className="global solo-schermo">
    {aperta && !soloStato && (mio
      ? <>{!s.attivo && <button type="button" onClick={riattiva}>Riattiva collegamento</button>} <button type="button" onClick={() => collega(ricerca)}>Cambia cartella</button> <button type="button" onClick={scollega}>Scollega</button></>
      : <button type="button" onClick={() => collega(ricerca)}>Collega Global</button>)}
    {aperta && !soloStato && !mio && <span className="nota">Collega la cartella di lavoro Global <strong>AAAAMMGG</strong></span>}
    <span>{dati ? <>Global aggiornato: <strong>{dati.salvato.slice(8, 10)}/{dati.salvato.slice(5, 7)} ore {dati.salvato.slice(11)}</strong> ({dati.file})</> : 'Zone di Global non ancora ricevute.'}</span>
    {dati?.sistema && <span className="datum">Map datum di Global: <strong>{dati.sistema}</strong></span>}
    {aperta && dati?.fermo && <strong className="oltre">Collegamento fermo dalle {dati.visto.slice(11)}</strong>}
    {mio && s.messaggio && <span className="nota">{s.messaggio}</span>}
  </div>);
}
