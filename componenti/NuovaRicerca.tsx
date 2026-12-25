'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { creaRicerca } from '@/app/azioni';
import type { Ricerca } from '@/lib/dati';
import Modulo from './Modulo';

const PIEMONTE = /\((TO|VC|NO|CN|AT|AL|BI|VB)\)$/;
const semplice = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function NuovaRicerca({ ricerche, ora }: { ricerche: Ricerca[]; ora: string }) {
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
      <div className="campi">
        <label className="largo">Comune
          <input name="comune" list="comuni" value={comune} onChange={e => setComune(e.target.value)} autoComplete="off" required placeholder="Scrivi le prime lettere e scegli" />
          <datalist id="comuni">{proposte.map(c => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="spunta"><input type="checkbox" checked={fuori} onChange={e => setFuori(e.target.checked)} /> Fuori Piemonte</label>
        <label className="largo">Località <input name="localita" /></label>
        <label>Inizio turno <input type="datetime-local" name="inizio" defaultValue={ora} required /></label>
        <label>Turno TAS <input name="turno_tas" /></label>
      </div>
      {uguali.length > 0 && (
        <div className="avviso">
          <strong>In questo comune esiste già una ricerca. È la stessa?</strong>
          {uguali.map(r => (
            <p key={r.id}><Link className="bottone" href={`/ricerca/${r.id}`}>Continua questa</Link>{' '}
              {r.localita ? `${r.localita}, ` : ''}relazione {r.numero_relazione ? `${r.numero_relazione}/${r.anno_relazione}` : 'mancante'}, iniziata il {r.inizio?.slice(0, 10).split('-').reverse().join('/')} ({r.stato})</p>
          ))}
        </div>
      )}
      <button className="primario">{uguali.length ? 'No, crea una nuova ricerca' : 'Crea ricerca'}</button>
    </Modulo>
  );
}
