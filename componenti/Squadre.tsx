'use client';
import { useEffect, useRef, useState } from 'react';
import { eliminaSquadra, salvaOrari, salvaSquadra, segnaTappa } from '@/app/azioni';
import type { Presenza } from '@/lib/dati';
import { durata, eFuori, MAX_COMPONENTI, MISSIONI, nomeGps, nomeSquadra, oltreLimite, oreBattuta, PROPRIO, prossima, TAPPE, TIPI, type Missione, type Squadra } from '@/lib/squadre';
import { dataOra, oraBreve, perInput } from '@/lib/tempo';
import Modulo from './Modulo';

type Base = { ricercaId: number; giorno: string; adesso: string; bloccato: boolean };

export function Tappa({ s, ricercaId }: { s: Squadra; ricercaId: number }) {
  const p = prossima(s);
  if (!p) return null;
  return <Modulo azione={segnaTappa} avviso="" className="tappa"><input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={s.id} />
    <button className="primario" name="tappa" value={p[0]}>{p[1]} ora</button></Modulo>;
}
export function Stato({ s, adesso }: { s: Squadra; adesso: string }) {
  if (s.rientro) return <span className="stato rientrata">Rientrata</span>;
  if (!s.uscita) return <span className="stato">Pronta</span>;
  const testo = s.termine_battuta ? 'In rientro, battuta di' : s.inizio_battuta ? 'In battuta da' : 'Uscita da';
  return <span className={`stato ${oltreLimite(s, adesso) ? 'oltre pulsa' : 'fuori'}`}>{testo} {durata(oreBattuta(s, adesso))}</span>;
}

/** Passaggi delle altre squadre sulla stessa mission. */
function altri(m: Missione | undefined, s?: Squadra) { return m?.passaggi.filter(p => p.squadra_id !== s?.id) ?? []; }
const racconta = (p: Missione['passaggi'][number]) => `${p.squadra} ${p.rientro ? `il ${dataOra(p.uscita).slice(0, 5)}${p.esito ? ` (${p.esito})` : ''}` : p.uscita ? '(fuori adesso)' : '(in preparazione)'}`;

export default function Squadre({ squadre, missioni, liberi, numeri, ricercaId, turnoId, giorno, adesso, bloccato }: Base & { squadre: Squadra[]; missioni: Missione[]; liberi: Presenza[]; numeri: Record<string, number>; turnoId: number }) {
  const [aperta, setAperta] = useState<{ s?: Squadra; copia?: Squadra; cosa: 'dati' | 'orari' } | null>(null);
  const finestra = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aperta) finestra.current?.showModal(); else finestra.current?.close(); }, [aperta]);
  const chiudi = () => setAperta(null);
  return (<>
    {!bloccato && <p className="solo-schermo"><button className="primario" onClick={() => setAperta({ cosa: 'dati' })}>Nuova squadra</button> <span className="nota">{liberi.length} soccorritori disponibili</span></p>}
    {!squadre.length && <p className="scheda vuoto">Nessuna squadra in questo turno.</p>}
    <div className="squadre">{squadre.map(s => (
      <section key={s.id} className={`scheda squadra ${eFuori(s) ? 'fuori' : ''} ${oltreLimite(s, adesso) ? 'oltre' : ''}`}>
        <header><h2>{nomeSquadra(s)} <small>{s.missione ? `Mission ${s.missione}` : 'Mission da assegnare'}</small></h2><Stato s={s} adesso={adesso} /></header>
        {altri(missioni.find(m => m.id === s.missione_id), s).length > 0 && <p className="nota">{s.missione} assegnata anche a: {altri(missioni.find(m => m.id === s.missione_id), s).map(racconta).join(', ')}</p>}
        <ol>{s.componenti.map((c, i) => <li key={c.presenza_id}><strong>{c.nominativo}</strong>{i === 0 && <em> team leader</em>}<small>{[c.ente, c.specializzazione, c.gps && `GPS ${nomeGps(c.gps)}`, c.radio && `radio ${c.radio}`].filter(Boolean).join(', ')}</small></li>)}</ol>
        {!s.rientro && !s.componenti.some(c => c.gps) && <p className="avviso">Manca il GPS: senza, la squadra non può uscire.</p>}
        <dl>{TAPPE.map(([k, t]) => <div key={k}><dt>{t}</dt><dd>{oraBreve(s[k], giorno) || '–'}</dd></div>)}</dl>
        {(s.esito || s.note) && <p>{s.esito && <strong>Esito: {s.esito}. </strong>}{s.note}</p>}
        <div className="comandi">
          {!bloccato && <><Tappa s={s} ricercaId={ricercaId} />
            <button onClick={() => setAperta({ s, cosa: 'orari' })}>Orari ed esito</button>
            <button onClick={() => setAperta({ s, cosa: 'dati' })}>Modifica</button>
            {s.rientro && <button onClick={() => setAperta({ copia: s, cosa: 'dati' })}>Nuova squadra, stesse persone</button>}</>}
          <a className="bottone" href={`/ricerca/${ricercaId}/squadre/${s.id}`}>Modulo da stampare</a>
        </div>
      </section>))}</div>
    <dialog ref={finestra} onClose={chiudi} aria-label="Squadra">
      {aperta?.cosa === 'dati' && <Dati key={aperta.s?.id ?? `nuova${aperta.copia?.id ?? ''}`} s={aperta.s} copia={aperta.copia} missioni={missioni} liberi={liberi} numeri={numeri} ricercaId={ricercaId} turnoId={turnoId} chiudi={chiudi} />}
      {aperta?.cosa === 'orari' && aperta.s && <Modulo azione={salvaOrari} fatto={chiudi}>
        <h2>{nomeSquadra(aperta.s)}, orari ed esito</h2>
        <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={aperta.s.id} />
        <div className="campi">{TAPPE.map(([k, t]) => <label key={k}>{t} <input type="datetime-local" name={k} defaultValue={perInput(aperta.s![k])} /></label>)}
          <label>Esito <select name="esito" defaultValue={aperta.s.esito ?? ''}><option value="">Da definire</option><option value="battuta">Battuta</option><option value="non battuta">Non battuta</option></select></label>
          <label className="intero">Note <textarea name="note" rows={3} defaultValue={aperta.s.note ?? ''} /></label></div>
        <button className="primario">Salva</button> <button type="button" onClick={chiudi}>Annulla</button>
      </Modulo>}
    </dialog>
  </>);
}

type Riga = { id: string; nome: string; gps: string; radio: string };
function Dati({ s, copia, missioni, liberi, numeri, ricercaId, turnoId, chiudi }: { s?: Squadra; copia?: Squadra; missioni: Missione[]; liberi: Presenza[]; numeri: Record<string, number>; ricercaId: number; turnoId: number; chiudi: () => void }) {
  const [tipo, setTipo] = useState((s ?? copia)?.tipo ?? 'SAR');
  const [numero, setNumero] = useState(s ? s.numero ?? '' : null);
  const [righe, setRighe] = useState<Riga[]>((s ?? copia)?.componenti.filter(c => s || liberi.some(p => p.id === c.presenza_id)).map(c => ({ id: c.presenza_id, nome: c.nominativo, gps: c.gps ?? '', radio: c.radio ?? '' })) ?? []);
  const [cerca, setCerca] = useState('');
  const [mission, setMission] = useState(String(s?.missione_id ?? ''));
  const prossimo = Math.max(0, ...missioni.map(m => Number(m.nome.slice(1)))) + 1;
  const passati = altri(missioni.find(m => String(m.id) === mission), s);
  const cambia = (i: number, v: Partial<Riga>) => setRighe(righe.map((r, k) => (k === i ? { ...r, ...v } : r)));
  const scelti = new Set(righe.map(r => r.id));
  // Chi viene tolto dalla squadra torna subito tra i disponibili.
  const tutti = [...(s?.componenti.map(c => ({ id: c.presenza_id, nominativo: c.nominativo, ente: c.ente, specializzazione: c.specializzazione })) ?? []), ...liberi];
  const proposte = tutti.filter((p, i) => !scelti.has(p.id) && tutti.findIndex(x => x.id === p.id) === i && `${p.nominativo} ${p.ente} ${p.specializzazione}`.toLowerCase().includes(cerca.toLowerCase()));
  return (<>
    <Modulo azione={salvaSquadra} fatto={chiudi}>
      <h2>{s ? nomeSquadra(s) : 'Nuova squadra'}</h2>
      <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="turno_id" value={turnoId} /><input type="hidden" name="id" value={s?.id ?? ''} />
      <input type="hidden" name="componenti" value={JSON.stringify(righe.map(({ id, gps, radio }) => ({ id, gps, radio })))} />
      <div className="campi">
        <label>Sigla squadra <select name="tipo" value={tipo} onChange={e => setTipo(e.target.value)}>{TIPI.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Numero <input name="numero" type="number" min={1} required value={numero ?? String((numeri[tipo] ?? 0) + 1)} onChange={e => setNumero(e.target.value)} /></label>
        <label>Mission assegnata <select name="missione" value={mission} onChange={e => setMission(e.target.value)}><option value="">Da assegnare</option>
          <optgroup label="Nuova">{MISSIONI.map(([k, n]) => <option key={k} value={`nuova:${k}`}>{k}{prossimo} ({k === 'P' ? 'nuovo' : 'nuova'} {n.toLowerCase()})</option>)}</optgroup>
          {missioni.length > 0 && <optgroup label="Già esistenti">{missioni.map(m => <option key={m.id} value={m.id}>{m.nome}{altri(m, s).length > 0 && `, ${altri(m, s).map(racconta).join(', ')}`}</option>)}</optgroup>}</select></label>
      </div>
      {passati.length > 0 && <p className="avviso">Questa mission è già stata assegnata a: {passati.map(racconta).join(', ')}. Confermando, la squadra la ripeterà.</p>}
      {copia && <p className="nota">Stesse persone di {nomeSquadra(copia)}, con un nome nuovo.{righe.length < copia.componenti.length && ' Chi manca non è più disponibile o è stato tolto.'}</p>}
      <h3>Componenti ({righe.length} di {MAX_COMPONENTI})</h3>
      {!righe.length && <p className="nota">Il primo che scegli è il team leader. Serve almeno un GPS per squadra.</p>}
      {righe.map((r, i) => <div key={r.id} className="componente">
        <span><strong>{i + 1}. {r.nome}</strong>{i === 0 ? <small>team leader</small> : <button type="button" className="testo" onClick={() => setRighe([r, ...righe.filter(x => x !== r)])}>Fai team leader</button>}</span>
        <div className="gps"><input placeholder="N. GPS" aria-label={`GPS di ${r.nome}`} disabled={r.gps === PROPRIO} value={r.gps === PROPRIO ? '' : r.gps} onChange={e => cambia(i, { gps: e.target.value })} />
          <label><input type="checkbox" aria-label={`${r.nome} ha un GPS proprio`} checked={r.gps === PROPRIO} onChange={e => cambia(i, { gps: e.target.checked ? PROPRIO : '' })} /> Proprio</label></div>
        <input placeholder="ID radio" aria-label={`Radio di ${r.nome}`} value={r.radio} onChange={e => cambia(i, { radio: e.target.value })} />
        <button type="button" aria-label={`Togli ${r.nome}`} onClick={() => setRighe(righe.filter(x => x !== r))}>Togli</button></div>)}
      {righe.length < MAX_COMPONENTI && <>
        <input type="search" placeholder="Cerca tra i disponibili" aria-label="Cerca tra i disponibili" value={cerca} onChange={e => setCerca(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
        <div className="disponibili">{proposte.map(p => <button type="button" key={p.id} onClick={() => { setRighe([...righe, { id: p.id, nome: p.nominativo, gps: '', radio: '' }]); setCerca(''); }}>{p.nominativo}<small>{[p.ente, p.specializzazione].filter(Boolean).join(', ')}</small></button>)}
          {!proposte.length && <p className="nota">Nessun soccorritore disponibile.</p>}</div></>}
      <button className="primario">Salva squadra</button> <button type="button" onClick={chiudi}>Annulla</button>
    </Modulo>
    {s && !s.uscita && <Modulo azione={eliminaSquadra} fatto={chiudi} conferma={`Eliminare la squadra ${nomeSquadra(s)}? I componenti tornano disponibili.`}>
      <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={s.id} /><button className="testo">Elimina squadra</button></Modulo>}
  </>);
}
