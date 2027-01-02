'use client';
import { useState } from 'react';
import { cambiaTurno } from '@/app/azioni';
import type { Presenza } from '@/lib/dati';
import { dataOra } from '@/lib/tempo';
import Modulo from './Modulo';
import { doveSta, nomiTurno } from '@/lib/postazioni';
import type { Turno } from '@/lib/dati';
import OperatoriTas from './OperatoriTas';
import TurnoTas from './TurnoTas';

export default function CambioTurno({ righe, ricercaId, ora, smonta, operatori, admin }: { smonta: Turno; operatori: string[]; admin: boolean; righe: Presenza[]; ricercaId: number; ora: string }) {
  const [esito, setEsito] = useState<Record<string, string>>({});
  const mancanti = righe.filter(r => !esito[r.id]).length;
  return (
    <Modulo azione={cambiaTurno} className="scheda">
      <h2>Nuovo turno</h2>
      <input type="hidden" name="ricerca_id" value={ricercaId} />
      <div className="campi">
        <label>Inizio nuovo turno <input type="datetime-local" name="inizio" defaultValue={ora} required /></label>
        <TurnoTas />
      </div>
      <section className="subentro"><h3>Cambiano anche gli operatori TAS 2</h3>
        {nomiTurno(smonta.operatori_tas2).length > 0 && <p>Smontano: {nomiTurno(smonta.operatori_tas2).map(n => `${n}${doveSta(smonta, n) && ` (${doveSta(smonta, n)})`}`).join(', ')}.</p>}
        <p><strong>Scegli chi subentra</strong> e segna chi usa il gestionale e chi Global Mapper. Se qualcuno resta, sceglilo di nuovo.</p>
        <OperatoriTas elenco={operatori} admin={admin} obbligatorio />
        <p className="nota">Le due postazioni si liberano: poi ogni PC chiederà se è quello del gestionale o di Global Mapper.</p></section>
      <h3>Risultano ancora presenti: {righe.length}</h3>
      {righe.length > 0 && <p><button type="button" onClick={() => setEsito(Object.fromEntries(righe.map(r => [r.id, esito[r.id] ?? 'resta'])))}>Segna &quot;resta&quot; tutti quelli senza scelta</button></p>}
      <div className="scorri"><table><tbody>{righe.map(r => (
        <tr key={r.id}>
          <td>{r.nominativo}<small>arrivo {dataOra(r.arrivo)}</small></td>
          <td className="scelte">{[['resta', 'Resta'], ['partito', 'È partito'], ['verificare', 'Da verificare']].map(([v, t]) => (
            <label key={v}><input type="radio" name={`esito_${r.id}`} value={v} required checked={esito[r.id] === v} onChange={() => setEsito({ ...esito, [r.id]: v })} /> {t}</label>))}</td>
          <td>{esito[r.id] === 'partito' && <input type="datetime-local" name={`ora_${r.id}`} aria-label={`Ora di partenza di ${r.nominativo}`} defaultValue={ora} required />}</td>
        </tr>))}</tbody></table></div>
      <button className="primario">Inizia nuovo turno</button>{mancanti > 0 && <span className="nota"> Mancano {mancanti} scelte</span>}
    </Modulo>
  );
}
