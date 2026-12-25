'use client';
import { useState } from 'react';
import { assegna } from '@/app/azioni';
import type { Presenza } from '@/lib/dati';
import { dataOra } from '@/lib/tempo';
import Modulo from './Modulo';

export default function InAttesa({ righe, ricercaId, vicine }: { righe: Presenza[]; ricercaId: number; vicine: string[] }) {
  // Si ricordano solo le scelte dell'operatore: le nuove registrazioni seguono la proposta.
  const [scelte, setScelte] = useState<Record<string, boolean>>({});
  const attiva = (id: string) => scelte[id] ?? vicine.includes(id);
  const n = righe.filter(r => attiva(r.id)).length;
  const tutte = (v: boolean) => setScelte(Object.fromEntries(righe.map(r => [r.id, v])));
  return (
    <Modulo azione={assegna} className="scheda" avviso="Fatto" fatto={() => setScelte({})}>
      <h2>Registrazioni in attesa <span className="conta">{righe.length}</span></h2>
      <p className="nota">Arrivate dal QR e non ancora assegnate. Sono già selezionate quelle vicine all&apos;orario dei turni di questa ricerca.</p>
      <p><button type="button" onClick={() => tutte(true)}>Seleziona tutte</button> <button type="button" onClick={() => tutte(false)}>Nessuna</button></p>
      <div className="scorri"><table>
        <thead><tr><th></th><th>Nominativo</th><th>Ente</th><th>Specializzazione</th><th>Arrivo</th><th>Partenza</th></tr></thead>
        <tbody>{righe.map(r => (
          <tr key={r.id} className={r.da_controllare ? 'controllare' : ''}>
            <td><input type="checkbox" name="presenza" value={r.id} aria-label={r.nominativo} checked={attiva(r.id)} onChange={e => setScelte({ ...scelte, [r.id]: e.target.checked })} /></td>
            <td>{r.nominativo}{r.motivi && <small>{r.motivi}</small>}</td><td>{r.ente}</td><td>{r.specializzazione}</td>
            <td className="num">{dataOra(r.arrivo)}</td><td className="num">{dataOra(r.partenza)}</td>
          </tr>))}</tbody>
      </table></div>
      <input type="hidden" name="ricerca_id" value={ricercaId} />
      <button className="primario" name="cosa" value="assegna">Assegna a questa ricerca ({n})</button>{' '}
      <button name="cosa" value="scarta">Scarta selezionate</button>
    </Modulo>
  );
}
