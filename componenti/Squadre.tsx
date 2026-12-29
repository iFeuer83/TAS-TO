'use client';
import { useEffect, useRef, useState } from 'react';
import { eliminaSquadra, salvaOrari, salvaSquadra, segnaTappa } from '@/app/azioni';
import type { Presenza } from '@/lib/dati';
import { durata, eFuori, MAX_COMPONENTI, MISSIONI, nomeGps, nomeSquadra, nomiTracce, oltreLimite, oreBattuta, PROPRIO, prossima, senzaSpecialista, TAPPE, TIPI, type Missione, type Squadra } from '@/lib/squadre';
import { dataOra, oraBreve, perInput } from '@/lib/tempo';
import { Copia } from './Coordinate';
import Icona from './Icona';
import Modulo from './Modulo';

type Base = { ricercaId: number; giorno: string; adesso: string; bloccato: boolean };

/** Passaggio che rischia di essere dimenticato: la scheda lampeggia finche' non viene segnato. */
export function attesa(s: Squadra) {
  if (s.rientro) return s.esito ? null : ({ classe: 'esito', testo: 'Manca l\'esito: aprilo da Orari ed esito.' } as const);
  if (!s.uscita) return { classe: 'uscita', testo: 'Ancora all\'UCL: segna l\'uscita dal PCA.' } as const;
  if (s.termine_battuta) return { classe: 'rientro', testo: 'Battuta terminata: segna il rientro al PCA.' } as const;
  return s.inizio_battuta ? null : ({ classe: 'inizio', testo: 'Uscita: segna l\'inizio battuta.' } as const);
}
export function Tappa({ s, ricercaId }: { s: Squadra; ricercaId: number }) {
  const p = prossima(s);
  if (!p) return null;
  return <Modulo azione={segnaTappa} avviso="" className="tappa"><input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={s.id} />
    <button className={`primario ${attesa(s) ? `lampeggia attende-${attesa(s)!.classe}` : ''}`} name="tappa" value={p[0]}>{p[1]} ora</button></Modulo>;
}
export function Stato({ s, adesso }: { s: Squadra; adesso: string }) {
  if (s.rientro) return s.esito === 'non battuta' ? <span className="stato non-battuta">Rientrata: non battuta</span> : <span className="stato rientrata">Rientrata</span>;
  if (!s.uscita) return <span className="stato">Pronta</span>;
  const testo = s.termine_battuta ? 'In rientro, battuta di' : s.inizio_battuta ? 'In battuta da' : 'Uscita da';
  const colore = s.termine_battuta ? 'in-rientro' : oltreLimite(s, adesso) ? 'oltre pulsa' : s.inizio_battuta ? 'in-battuta' : 'fuori';
  return <span className={`stato ${colore}`}>{testo} {durata(oreBattuta(s, adesso))}</span>;
}

/** Passaggi delle altre squadre sulla stessa mission. */
function altri(m: Missione | undefined, s?: Squadra) { return m?.passaggi.filter(p => p.squadra_id !== s?.id) ?? []; }
const racconta = (p: Missione['passaggi'][number]) => `${p.squadra} ${p.rientro ? `il ${dataOra(p.uscita).slice(0, 5)}${p.esito ? ` (${p.esito})` : ''}` : p.uscita ? '(fuori adesso)' : '(in preparazione)'}`;

export default function Squadre({ squadre, missioni, liberi, numeri, ricercaId, turnoId, giorno, adesso, bloccato }: Base & { squadre: Squadra[]; missioni: Missione[]; liberi: Presenza[]; numeri: Record<string, number>; turnoId: number }) {
  const [aperta, setAperta] = useState<{ s?: Squadra; cosa: 'dati' | 'orari' } | null>(null);
  const finestra = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aperta) finestra.current?.showModal(); else finestra.current?.close(); }, [aperta]);
  const chiudi = () => setAperta(null);
  // In alto le squadre ancora in gioco, dalla piu' recente; in basso le rientrate, dall'ultima rientrata.
  const attive = squadre.filter(s => !s.rientro).sort((a, b) => b.progressivo - a.progressivo);
  const rientrate = squadre.filter(s => s.rientro).sort((a, b) => b.rientro!.localeCompare(a.rientro!) || b.progressivo - a.progressivo);
  const scheda = (s: Squadra) => {
    const a = bloccato ? null : attesa(s);
    return (
      <section key={s.id} className={`scheda squadra ${eFuori(s) ? 'fuori' : ''} ${oltreLimite(s, adesso) ? 'oltre' : ''} ${s.inizio_battuta && !s.termine_battuta && !s.rientro ? 'battuta' : ''} ${a ? `attende attende-${a.classe}` : ''} ${s.rientro && s.esito === 'non battuta' ? 'non-battuta' : ''}`}>
        <header><Icona di={s.tipo} lato={52} /><h2>{nomeSquadra(s)} <small>{s.missione && <Icona di={s.missione[0]} lato={18} />} {s.missione ? `Mission ${s.missione}` : 'Mission da assegnare'}</small></h2><Stato s={s} adesso={adesso} /></header>
        {a && <p className="richiamo solo-schermo">{a.testo}</p>}
        {altri(missioni.find(m => m.id === s.missione_id), s).length > 0 && <p className="nota">{s.missione} assegnata anche a: {altri(missioni.find(m => m.id === s.missione_id), s).map(racconta).join(', ')}</p>}
        <ol>{s.componenti.map((c, i) => <li key={c.presenza_id}><strong>{c.nominativo}</strong>{i === 0 && <em> team leader</em>}<small>{[c.ente, c.specializzazione, c.gps && `GPS ${nomeGps(c.gps)}`, c.radio && `radio ${c.radio}`].filter(Boolean).join(', ')}</small></li>)}</ol>
        {!s.rientro && !s.componenti.some(c => c.gps) && <p className="avviso">Manca il GPS: senza, la squadra non può uscire.</p>}
        <dl>{TAPPE.map(([k, t]) => <div key={k}><dt>{t}</dt><dd>{oraBreve(s[k], giorno) || '–'}</dd></div>)}</dl>
        {(s.esito || s.note) && <p>{s.esito && <strong className={s.esito === 'non battuta' ? 'esito-negativo' : ''}>Esito: {s.esito}. </strong>}{s.note}</p>}
        {s.rientro && nomiTracce(s).length > 0 && <div className="tracce-nomi solo-schermo">
          <strong>{s.tipo === 'SAPR' ? 'File KML/KMZ' : 'File GPX'} da rinominare in Global Mapper</strong>
          <ul>{nomiTracce(s).map(n => <li key={n}><code>{n}</code> <Copia testo={n} cosa={`nome ${n}`} /></li>)}</ul></div>}
        <div className="comandi">
          {!bloccato && <><Tappa s={s} ricercaId={ricercaId} />
            <button onClick={() => setAperta({ s, cosa: 'orari' })}>Orari ed esito</button>
            <button onClick={() => setAperta({ s, cosa: 'dati' })}>Modifica</button></>}
          <a className="bottone" href={`/ricerca/${ricercaId}/squadre/${s.id}`}>Modulo da stampare</a>
        </div>
      </section>);
  };
  return (<>
    {!bloccato && <p className="solo-schermo"><button className="primario" onClick={() => setAperta({ cosa: 'dati' })}>Nuova squadra</button> <span className="nota">{liberi.length} soccorritori disponibili</span></p>}
    {!squadre.length && <p className="scheda vuoto">Nessuna squadra in questo turno.</p>}
    {attive.length > 0 && <div className="squadre">{attive.map(scheda)}</div>}
    {rientrate.length > 0 && <><h2 className="titolo-rientrate">Rientrate ({rientrate.length})</h2><div className="squadre">{rientrate.map(scheda)}</div></>}
    <dialog ref={finestra} onClose={chiudi} aria-label="Squadra">
      {aperta?.cosa === 'dati' && <Dati key={aperta.s?.id ?? 'nuova'} s={aperta.s} missioni={missioni} liberi={liberi} numeri={numeri} ricercaId={ricercaId} turnoId={turnoId} chiudi={chiudi} />}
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
function Dati({ s, missioni, liberi, numeri, ricercaId, turnoId, chiudi }: { s?: Squadra; missioni: Missione[]; liberi: Presenza[]; numeri: Record<string, number>; ricercaId: number; turnoId: number; chiudi: () => void }) {
  const [tipo, setTipo] = useState(s?.tipo ?? 'SAR');
  // Il numero lo assegna l'app: il successivo della sigla scelta.
  const numero = s && s.tipo === tipo ? s.numero ?? '' : String((numeri[tipo] ?? 0) + 1);
  const [righe, setRighe] = useState<Riga[]>(s?.componenti.map(c => ({ id: c.presenza_id, nome: c.nominativo, gps: c.gps ?? '', radio: c.radio ?? '' })) ?? []);
  const [cerca, setCerca] = useState('');
  const [lettera, setLettera] = useState(s?.missione?.[0] ?? '');
  // Si propone il numero successivo al piu' alto gia' usato; l'operatore puo' cambiarlo.
  const [cifre, setCifre] = useState(s?.missione?.slice(1) ?? String(Math.max(0, ...missioni.map(m => Number(m.nome.slice(1)))) + 1));
  const sigla = lettera && Number(cifre) ? `${lettera}${Number(cifre)}` : '';
  const passati = altri(missioni.find(m => m.nome === sigla), s);
  // Le mission gia' date in questa ricerca, per averle sott'occhio mentre si sceglie.
  const usate = missioni.filter(m => altri(m, s).length > 0);
  // Stesso numero con un'altra lettera: non si puo'.
  const occupato = sigla ? usate.find(m => m.nome !== sigla && Number(m.nome.slice(1)) === Number(cifre))?.nome : undefined;
  const cambia = (i: number, v: Partial<Riga>) => setRighe(righe.map((r, k) => (k === i ? { ...r, ...v } : r)));
  const scelti = new Set(righe.map(r => r.id));
  // Chi viene tolto dalla squadra torna subito tra i disponibili.
  const tutti = [...(s?.componenti.map(c => ({ id: c.presenza_id, nominativo: c.nominativo, ente: c.ente, specializzazione: c.specializzazione })) ?? []), ...liberi];
  const proposte = tutti.filter((p, i) => !scelti.has(p.id) && tutti.findIndex(x => x.id === p.id) === i && `${p.nominativo} ${p.ente} ${p.specializzazione}`.toLowerCase().includes(cerca.toLowerCase()));
  const mancante = senzaSpecialista(tipo, righe.map(r => tutti.find(p => p.id === r.id)?.specializzazione ?? null));
  // Si chiede conferma quando la squadra e' nuova o cambiano sigla o componenti, non per un GPS o una radio.
  const cambiata = !s || s.tipo !== tipo || s.componenti.map(c => c.presenza_id).sort().join() !== righe.map(r => r.id).sort().join();
  const avviso = [
    passati.length > 0 && sigla !== s?.missione ? `${sigla} è già stata assegnata a: ${passati.map(racconta).join(', ')}.` : '',
    mancante && cambiata ? mancante : ''
  ].filter(Boolean).join('\n\n');
  return (<>
    <Modulo azione={salvaSquadra} fatto={chiudi} conferma={avviso ? `${avviso}\n\nProcedere comunque?` : undefined}>
      <h2>{s ? nomeSquadra(s) : 'Nuova squadra'}</h2>
      <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="turno_id" value={turnoId} /><input type="hidden" name="id" value={s?.id ?? ''} />
      <input type="hidden" name="componenti" value={JSON.stringify(righe.map(({ id, gps, radio }) => ({ id, gps, radio })))} />
      <div className="sigle" role="radiogroup" aria-label="Sigla squadra">{TIPI.map(t => <label key={t}><input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} /><Icona di={t} lato={38} />{t}</label>)}</div>
      <div className="campi">
        <label>Numero (automatico) <input name="numero" readOnly className="fisso" value={numero} /></label>
        <label>Mission assegnata <span className="mission">
          <select name="mission_tipo" aria-label="Zona, Linea o Punto" required value={lettera} onChange={e => setLettera(e.target.value)}><option value="">Z, L o P…</option>{MISSIONI.map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}</select>
          <input name="mission_numero" type="number" min={1} max={9999} aria-label="Numero della mission" placeholder="N." required value={cifre} onChange={e => setCifre(e.target.value)} /></span></label>
      </div>
      {usate.length > 0 && <p className="nota">Già assegnate: {usate.map(m => `${m.nome} (${altri(m, s).map(p => p.squadra).join(', ')})`).join(' · ')}</p>}
      {occupato && <p className="avviso">Il numero {Number(cifre)} è già usato da {occupato}: scegline un altro.</p>}
      {passati.length > 0 && <p className="avviso">Attenzione: {sigla} è già stata assegnata a: {passati.map(racconta).join(', ')}. Puoi confermare lo stesso.</p>}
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
      {mancante && <p className="avviso" role="status">{mancante} Puoi procedere lo stesso.</p>}
      <button className="primario" disabled={!!occupato}>Salva squadra</button> <button type="button" onClick={chiudi}>Annulla</button>
    </Modulo>
    {s && !s.uscita && <Modulo azione={eliminaSquadra} fatto={chiudi} conferma={`Eliminare la squadra ${nomeSquadra(s)}? I componenti tornano disponibili.`}>
      <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={s.id} /><button className="testo">Elimina squadra</button></Modulo>}
  </>);
}
