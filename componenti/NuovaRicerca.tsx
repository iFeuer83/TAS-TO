'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { creaRicerca } from '@/app/azioni';
import Modulo from './Modulo';
import OperatoriTas from './OperatoriTas';
import TurnoTas from './TurnoTas';

const PIEMONTE = /\((TO|VC|NO|CN|AT|AL|BI|VB)\)$/;
const semplice = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export type Nota = { id: number; comune: string; stato: string; apribile: boolean; riapribile: boolean; dettagli: string };
export default function NuovaRicerca({ ricerche, ora, provaAperta, operatori, admin }: { operatori: string[]; admin: boolean; ricerche: Nota[]; provaAperta?: number; ora: string }) {
  const [comuni, setComuni] = useState<string[]>([]);
  const [fuori, setFuori] = useState(false);
  const [comune, setComune] = useState('');
  useEffect(() => { fetch('/comuni.json').then(r => r.json()).then(setComuni); }, []);
  const cerca = semplice(comune);
  const proposte = cerca.length < 2 ? [] : comuni
    .filter(c => (fuori || PIEMONTE.test(c)) && semplice(c).includes(cerca))
    .sort((a, b) => Number(semplice(b).startsWith(cerca)) - Number(semplice(a).startsWith(cerca))).slice(0, 40);
  const uguali = ricerche.filter(r => r.comune === comune);
  return (
    <Modulo azione={creaRicerca} className="scheda">
      <h2>Nuova ricerca</h2>
      <div className="scelta tipo-ricerca"><label className="vera"><input type="radio" name="tipo" value="vera" required /><span>Apri ricerca vera<small>Intervento reale</small></span></label><label className="finta"><input type="radio" name="tipo" value="prova" required disabled={!!provaAperta} /><span>Simula una ricerca<small>20 soccorritori inventati in 5 minuti</small></span></label></div>
      {provaAperta && <p className="nota">C&apos;è già una ricerca simulata aperta: <Link href={`/ricerca/${provaAperta}`}>continua quella</Link>.</p>}
      <div className="campi">
        <label className="largo">Comune
          <input name="comune" list="comuni" value={comune} onChange={e => setComune(e.target.value)} autoComplete="off" required placeholder="Scrivi le prime lettere e scegli" />
          <datalist id="comuni">{proposte.map(c => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="spunta"><input type="checkbox" checked={fuori} onChange={e => setFuori(e.target.checked)} /> Fuori Piemonte</label>
        <label className="largo">Località (facoltativa) <input name="localita" /></label>
        <label>Inizio turno <input type="datetime-local" name="inizio" defaultValue={ora} required /></label>
        <TurnoTas />
        <OperatoriTas elenco={operatori} admin={admin} obbligatorio />
      </div>
      {uguali.length > 0 && (
        <div className="avviso">
          <strong>In questo comune esiste già una ricerca. È la stessa?</strong>
          {uguali.map(r => (
            <p key={r.id}>{r.apribile ? <><Link className="bottone" href={`/ricerca/${r.id}`}>{r.stato === 'aperta' ? 'Continua questa' : 'Apri'}</Link> {r.dettagli} ({r.stato})</>
              : r.riapribile ? 'Chiusa da poco: puoi riaprirla da "Chiuse di recente", in questa pagina.' : 'Già chiusa: se è la stessa, chiedi a un admin di riaprirla.'}</p>
          ))}
        </div>
      )}
      <button className="primario crea"><span className="solo-vera">{uguali.length ? 'No, crea una nuova ricerca' : 'Crea ricerca'}</span><span className="solo-finta">Crea ricerca simulata</span></button>
    </Modulo>
  );
}
