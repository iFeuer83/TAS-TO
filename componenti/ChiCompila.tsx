'use client';
import { useEffect, useRef, useState } from 'react';
import { dichiaraOperatore } from '@/app/azioni';
import { doveSta, nomiTurno, POSTAZIONI, type Postazioni } from '@/lib/postazioni';
import Aggiorna from './Aggiorna';
import Modulo from './Modulo';
import NuovoTas from './NuovoTas';

type Props = { turno: Postazioni & { id: number; ricerca_id: number; operatori_tas2: string | null }; elenco: string[]; attuale: string | null; dichiarato: boolean; admin: boolean };
/** Nome di chi usa questo PC, chiesto a ogni nuovo turno: finisce nel registro accanto all'utente, che e' condiviso. */
export default function ChiCompila({ turno, elenco, attuale, dichiarato, admin }: Props) {
  const [cambia, setCambia] = useState(false);
  const aperta = cambia || !dichiarato, finestra = useRef<HTMLDialogElement>(null);
  const [nome, setNome] = useState(''), [posti, setPosti] = useState<string[]>([]);
  // Sul telefono si consulta soltanto: non si chiede nulla.
  useEffect(() => {
    const d = finestra.current!;
    if (!aperta || matchMedia('(max-width:700px)').matches) { d.close(); return; }
    if (!d.open) d.showModal();
  }, [aperta]);
  const inTurno = nomiTurno(turno.operatori_tas2), altri = elenco.filter(n => !inTurno.includes(n));
  const scegli = (n: string) => { setNome(n); setPosti(POSTAZIONI.filter(([k]) => turno[k] === n).map(([k]) => k)); };
  const chiudi = () => { setCambia(false); setNome(''); setPosti([]); };
  const lascia = POSTAZIONI.filter(([k]) => posti.includes(k) && turno[k] && turno[k] !== nome);
  return <><p className="chi-compila solo-schermo">{dichiarato && <span>Su questo PC: <strong>{attuale ?? 'admin, senza nome'}</strong>{attuale && doveSta(turno, attuale) && ` (${doveSta(turno, attuale)})`}</span>}<button type="button" onClick={() => setCambia(true)}>{dichiarato ? 'Cambia' : 'Chi usa questo PC?'}</button></p>
    <dialog ref={finestra} className="chi-dialogo" aria-labelledby="chi-titolo" onCancel={e => { if (!dichiarato) e.preventDefault(); }} onClose={() => { if (dichiarato) chiudi(); else if (!matchMedia('(max-width:700px)').matches) finestra.current?.showModal(); }}>
      {aperta && <Modulo azione={dichiaraOperatore} fatto={chiudi} avviso=""><Aggiorna />
        <h2 id="chi-titolo">Chi sta usando questo PC?</h2><p className="nota">Il nome resta nel registro delle modifiche. Si chiede su ogni PC e a ogni cambio turno.</p>
        <input type="hidden" name="ricerca_id" value={turno.ricerca_id} /><input type="hidden" name="turno_id" value={turno.id} /><input type="hidden" name="nome" value={nome} />
        {inTurno.length > 0 && <div className="chi-nomi">{inTurno.map(n => <button key={n} type="button" aria-pressed={nome === n} onClick={() => scegli(n)}><strong>{n}</strong><small>{doveSta(turno, n) || 'postazione da segnare'}</small></button>)}</div>}
        <label>{inTurno.length ? 'Un altro TAS 2' : 'Operatore TAS 2'} <select value={inTurno.includes(nome) ? '' : nome} onChange={e => scegli(e.target.value)}><option value="">Scegli…</option>{altri.map(n => <option key={n}>{n}</option>)}</select></label>
        <NuovoTas admin={admin} fatto={scegli} />
        {nome && <div className="chi-posti"><span className="etichetta-campo">{nome} usa</span><div className="scelta">{POSTAZIONI.map(([k, v]) => <label key={k}><input type="checkbox" name={k} value="si" checked={posti.includes(k)} onChange={e => setPosti(e.target.checked ? [...posti, k] : posti.filter(x => x !== k))} /> {v}</label>)}</div>
          {lascia.map(([k, v]) => <p key={k} className="nota">{v}: prende il posto di {turno[k]}.</p>)}</div>}
        <p className="comandi"><button className="primario" disabled={!nome || !posti.length}>Conferma</button>{dichiarato && <button type="button" onClick={chiudi}>Annulla</button>}</p>
        {admin && !dichiarato && <p><button className="testo" name="cosa" value="admin">Sono un admin e non compilo: entra senza nome</button></p>}
      </Modulo>}
    </dialog></>;
}
