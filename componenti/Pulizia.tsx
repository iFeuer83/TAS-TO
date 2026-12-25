'use client';
import { useState } from 'react';
import { pulisciRegistrazioni } from '@/app/azioni';
import type { DaPulire } from '@/lib/dati';
import { dataOra, ORE_RECENTI } from '@/lib/tempo';
import Modulo from './Modulo';
export default function Pulizia({ righe, residui, attive, visto }: { righe: DaPulire[]; residui: number; attive: string[]; visto: string }) {
  const [recenti, setRecenti] = useState(false);
  const nuove = righe.filter(r => r.recente).length, n = recenti ? righe.length : righe.length - nuove, scartate = righe.filter(r => r.scartata).length;
  return <section className="scheda" id="pulizia"><h2>Pulizia delle registrazioni <span className="conta">{righe.length}</span></h2>
    <p>Cancella le registrazioni non assegnate a nessuna ricerca{scartate > 0 && `, comprese ${scartate} scartate`}. L&apos;archivio delle ricerche non viene toccato. Il foglio Google va svuotato a parte.</p>
    {attive.length > 0 ? <p className="avviso">C&apos;è una ricerca aperta ({attive.join(', ')}): le registrazioni in attesa potrebbero servire. Chiudila prima di pulire.</p>
      : !righe.length && !residui ? <p className="nota">Non c&apos;è nulla da pulire.</p> : <>
        {righe.length > 0 && <details><summary>Vedi chi verrebbe cancellato</summary><ul className="elenco-operatori">{righe.map(r => <li key={r.id}><span>{r.nominativo}<small>{dataOra(r.quando)}{r.scartata ? ', scartata' : ''}{r.recente ? ', recente' : ''}</small></span></li>)}</ul></details>}
        <Modulo azione={pulisciRegistrazioni} avviso="Pulizia completata" conferma={`Cancellare per sempre ${n} registrazioni non assegnate? Non si possono recuperare.`}>
          <input type="hidden" name="visto" value={visto} />
          {nuove > 0 && <p className="avviso"><strong>{nuove} registrazioni sono delle ultime {ORE_RECENTI} ore</strong> e vengono conservate: potrebbero essere di un intervento appena iniziato.<br />
            <label><input type="checkbox" name="recenti" value="si" checked={recenti} onChange={e => setRecenti(e.target.checked)} /> Cancella anche queste</label></p>}
          {n + residui > 0 ? <button className="primario">{n ? `Cancella ${n} registrazioni` : 'Cancella i dati residui'}</button> : null}
          {residui > 0 && <p className="nota">Si cancellano anche {residui} risposte del modulo rimaste senza soccorritore, come partenze mai abbinate.</p>}
        </Modulo></>}</section>;
}
