'use client';
import { useEffect, useRef, useState } from 'react';
import { annullaEvento, salvaEvento } from '@/app/azioni';
import type { Evento } from '@/lib/dati';
import { dataOra, perInput } from '@/lib/tempo';
import CampoCoordinate, { MostraCoordinate } from './Coordinate';
import Modulo from './Modulo';
import Stampa from './Stampa';

export const COME = [['P', 'Persona'], ['T', 'Telefono'], ['R', 'Radio']] as const;

const unite = (e: Evento) => [e.coordinate1, e.coordinate2].filter(Boolean).join(' ');

function Campi({ e, ricercaId, ora, nomi }: { e?: Evento; ricercaId: number; ora: string; nomi: string[] }) {
  // Finche' non si tocca, l'ora segue l'orologio: il modulo puo' restare aperto a lungo.
  const [quando, setQuando] = useState<string | null>(e ? perInput(e.quando) : null);
  return <>
    <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={e?.id ?? ''} />
    <div className="campi evento">
      <label>Data e ora <input type="datetime-local" name="quando" value={quando ?? ora} onChange={x => setQuando(x.target.value)} required /></label>
      <label>Chi <input name="chi" list="chi" defaultValue={e?.chi} autoComplete="off" required /></label>
      <div className="largo"><span>Come</span><div className="scelta">{COME.map(([k, t]) => <label key={k}><input type="radio" name="come" value={k} defaultChecked={e ? e.come === k : k === 'R'} /> {t}</label>)}</div></div>
      <label className="intero">Informazioni, evento <textarea name="evento" rows={2} defaultValue={e?.evento} required /></label>
      <label className="spunta intero"><input type="checkbox" name="importante" defaultChecked={!!e?.importante} /> Importante: da comunicare su Telegram</label>
      <CampoCoordinate nome="coordinate" titolo="Coordinate WGS 84 (facoltative)" valore={e ? unite(e) : ''} />
    </div><datalist id="chi">{nomi.map(n => <option key={n} value={n} />)}</datalist></>;
}

export default function Cronologico({ eventi, nomi, ricercaId, ora, bloccato }: { eventi: Evento[]; nomi: string[]; ricercaId: number; ora: string; bloccato: boolean }) {
  const [giro, setGiro] = useState(0);
  const [aperto, setAperto] = useState<Evento | null>(null);
  const [giorno, setGiorno] = useState('');
  const [cerca, setCerca] = useState('');
  const finestra = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aperto) finestra.current?.showModal(); else finestra.current?.close(); }, [aperto]);
  const giorni = [...new Set(eventi.map(e => e.quando.slice(0, 10)))];
  const viste = eventi.filter(e => (!giorno || e.quando.startsWith(giorno)) && `${e.chi} ${e.evento}`.toLowerCase().includes(cerca.toLowerCase()));
  return (<>
    {!bloccato && <Modulo azione={salvaEvento} className="scheda solo-schermo" avviso="Evento registrato" fatto={() => setGiro(giro + 1)}>
      <h2>Nuovo evento</h2><Campi key={giro} ricercaId={ricercaId} ora={ora} nomi={nomi} /><button className="primario">Registra</button></Modulo>}
    <div className="strumenti solo-schermo">
      <input type="search" placeholder="Cerca negli eventi" aria-label="Cerca negli eventi" value={cerca} onChange={e => setCerca(e.target.value)} />
      <select aria-label="Giorno" value={giorno} onChange={e => setGiorno(e.target.value)}><option value="">Tutti i giorni</option>{giorni.map(g => <option key={g} value={g}>{dataOra(g)}</option>)}</select>
      <Stampa /><a className="bottone" href={`/ricerca/${ricercaId}/cronologico/csv`}>Esporta per Excel</a></div>
    <div className="scorri"><table className="gestionale cronologico schede">
      <thead><tr><th>Data</th><th>Ora</th><th>Chi</th><th>Come<small>P = di persona<br />T = telefono<br />R = radio</small></th><th>Informazioni - Evento</th><th>Coordinate<small>(map datum WGS 84)</small></th><th className="solo-schermo"></th></tr></thead>
      <tbody>{viste.map(e => <tr key={e.id} className={e.annullata ? 'annullata' : ''}>
        <td data-t="Data" className="num">{dataOra(e.quando).slice(0, 10)}</td><td data-t="Ora" className="num"><strong>{e.quando.slice(11)}</strong></td><td data-t="Chi">{e.chi}</td><td data-t="Come">{e.come}</td><td className="testo-evento">{e.evento}{e.origine && <small className="solo-schermo">registrato in automatico</small>}</td><td className="cella-coordinate"><MostraCoordinate valore={unite(e)} /></td>
        <td className="solo-schermo">{!bloccato && (e.annullata ? 'Annullata' : <button onClick={() => setAperto(e)} aria-label={`Modifica evento delle ${e.quando.slice(11)}`}>Modifica</button>)}</td></tr>)}
        {!viste.length && <tr><td colSpan={7} className="vuoto">{eventi.length ? 'Nessun evento corrisponde alla ricerca.' : 'Nessun evento registrato.'}</td></tr>}</tbody></table></div>
    <dialog ref={finestra} onClose={() => setAperto(null)} aria-label="Modifica evento">{aperto && <>
      <Modulo key={aperto.id} azione={salvaEvento} fatto={() => setAperto(null)}><h2>Modifica evento</h2><Campi e={aperto} ricercaId={ricercaId} ora={ora} nomi={nomi} />
        <button className="primario">Salva</button> <button type="button" onClick={() => setAperto(null)}>Chiudi</button></Modulo>
      <Modulo azione={annullaEvento} fatto={() => setAperto(null)} conferma="Annullare questo evento? Resta nel cronologico, barrato."><input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={aperto.id} /><button className="testo">Annulla evento</button></Modulo></>}</dialog>
  </>);
}
