'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { faiUscire, risolviPartenza, salvaPresenza, segnaPartiti, togliPresenza } from '@/app/azioni';
import type { Presenza, Sospesa } from '@/lib/dati';
import { durata, eFuori, nomeSquadra, oltreLimite, ORE_BATTUTA, oreBattuta, type Squadra } from '@/lib/squadre';
import { dataOra, oraBreve, perInput } from '@/lib/tempo';
import Icona from './Icona';
import Modulo from './Modulo';

const parole = (s: string) => s.split(/\s+/);
/** Propone un nome solo se e' l'unico compatibile; a confermare e' sempre l'operatore. */
function proposta(s: Sospesa, presenti: Presenza[]) {
  const a = parole(s.nominativo);
  const v = presenti.filter(p => { const b = parole(p.nominativo); return a.every(x => b.includes(x)) || b.every(x => a.includes(x)); });
  return v.length === 1 ? v[0].id : '';
}

type Props = { righe: Presenza[]; presenti: Presenza[]; sospese: Sospesa[]; ricercaId: number; giorno: string; ora: string; adesso: string; attive: Squadra[]; dati: ReactNode; comandi: ReactNode; bloccato: boolean; enti: string[]; spec: string[]; segnali: Record<string, number> | null };

export default function Elenco({ righe, presenti, sospese, ricercaId, giorno, ora, adesso, attive, dati, comandi, bloccato, enti, spec, segnali }: Props) {
  const diChi = new Map(attive.flatMap(s => s.componenti.map(c => [c.presenza_id, s] as const)));
  const fuori = (r: Presenza) => { const s = diChi.get(r.id); return !!s && eFuori(s); };
  const oltre = (r: Presenza) => { const s = diChi.get(r.id); return !!s && oltreLimite(s, adesso); };
  const ucl = (r: Presenza) => !r.partenza && !fuori(r);
  const via = (r: Presenza) => !!r.partenza && !fuori(r);
  const [aperta, setAperta] = useState<Presenza | 'nuova' | null>(null);
  const [cerca, setCerca] = useState('');
  const [filtro, setFiltro] = useState('tutti');
  const [sigla, setSigla] = useState('');
  const [ordine, setOrdine] = useState('liberi');
  // Scelta di piu' persone da segnare partite insieme: null quando non e' in corso.
  const [scelti, setScelti] = useState<string[] | null>(null);
  const [stampa, setStampa] = useState(false);
  // La stampa e' il registro ufficiale: resta sempre in ordine di arrivo, come i numeri progressivi.
  useEffect(() => {
    const prima = () => flushSync(() => setStampa(true)), dopo = () => setStampa(false);
    addEventListener('beforeprint', prima); addEventListener('afterprint', dopo);
    return () => { removeEventListener('beforeprint', prima); removeEventListener('afterprint', dopo); };
  }, []);
  const specDi = (r: Presenza) => r.specializzazione ?? 'Non indicata';
  // Se la specializzazione scelta non ha piu' nessuno, il suo tasto sparisce e il filtro con lui.
  const scelto = righe.some(r => !via(r) && specDi(r) === sigla) ? sigla : '';
  const finestra = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (aperta) finestra.current?.showModal(); else finestra.current?.close(); }, [aperta]);
  const p = aperta && aperta !== 'nuova' ? aperta : null;
  const viste = righe.map((r, i) => ({ ...r, n: i + 1 })).filter(r =>
    (filtro === 'tutti' || (filtro === 'presenti' ? ucl(r) : filtro === 'fuori' ? fuori(r) : filtro === 'partiti' ? via(r) : filtro === 'oltre' ? oltre(r) : r.da_controllare)) &&
    (!scelto || (specDi(r) === scelto && (filtro === 'partiti' || !via(r)))) &&
    `${r.nominativo} ${r.cellulare} ${r.ente} ${r.specializzazione}`.toLowerCase().includes(cerca.toLowerCase()));
  // Liberi all'UCL, poi assegnati, in battuta e in fondo i rientrati in sede.
  const gruppo = (r: Presenza) => fuori(r) ? 2 : via(r) ? 3 : diChi.has(r.id) ? 1 : 0;
  if (!stampa && ordine !== 'arrivo') viste.sort((a, b) => (ordine === 'liberi' ? gruppo(a) - gruppo(b) : 0) || a.nominativo.localeCompare(b.nominativo, 'it'));
  // La scelta resta anche cambiando ricerca o filtro; chi intanto parte o esce in battuta ne esce da solo.
  const daSegnare = righe.filter(r => scelti?.includes(r.id) && ucl(r)), inVista = viste.filter(ucl);
  const tutti = inVista.length > 0 && inVista.every(r => scelti?.includes(r.id));
  const spunta = (ids: string[], si: boolean) => setScelti(v => [...(v ?? []).filter(x => !ids.includes(x)), ...(si ? ids : [])]);
  const conta = { tutti: righe.length, presenti: righe.filter(ucl).length, fuori: righe.filter(fuori).length, partiti: righe.filter(via).length, oltre: righe.filter(oltre).length, controllare: righe.filter(r => r.da_controllare).length };
  const scelta = (nome: string, voci: string[], v?: string | null) => (
    <select name={nome} defaultValue={v ?? ''} required><option value="">Scegli…</option>{voci.map(x => <option key={x}>{x}</option>)}</select>);
  const riquadri = [['tutti', 'Totale', 'gruppo'], ['presenti', 'All\'UCL', 'ucl'], ['fuori', 'In battuta', 'scarpone'], ['oltre', `In battuta da più di ${ORE_BATTUTA} ore`, 'orologio'], ['partiti', 'Rientrati in sede', 'sede'], ['controllare', 'Da controllare', 'attenzione']] as const;
  // Chi e' rientrato in sede non conta: la riga serve a sapere su chi si puo' fare conto.
  const specialita = Object.entries(righe.filter(r => !via(r)).reduce<Record<string, number>>((t, r) => { const k = specDi(r); t[k] = (t[k] ?? 0) + 1; return t; }, {})).sort(([a], [b]) => a.localeCompare(b, 'it'));
  return (<>
    <div className="intestazione">
      {dati}
      <div className="contatori solo-schermo">{riquadri.map(([k, titolo, disegno]) => (
        <button key={k} aria-pressed={filtro === k} className={`${k} ${conta[k] ? '' : 'zero'}`} onClick={() => setFiltro(filtro === k ? 'tutti' : k)}><Icona di={disegno} lato={46} /><strong key={conta[k]} className={conta[k] && (k === 'fuori' || k === 'oltre' || k === 'controllare') ? 'pulsa' : ''}>{conta[k]}</strong>{titolo}</button>))}</div>
      {specialita.length > 0 && <ul className="specialita solo-schermo" aria-label="Specializzazioni presenti">{specialita.map(([nome, n]) => (
        <li key={nome}><button aria-pressed={scelto === nome} onClick={() => setSigla(scelto === nome ? '' : nome)}><Icona di={nome} lato={20} />{nome}<strong>{n}</strong></button></li>))}</ul>}
    </div>
    {comandi}
    {sospese.length > 0 && !bloccato && (
      <section className="scheda avviso solo-schermo">
        <h2>Partenze da abbinare <span className="conta">{sospese.length}</span></h2>
        {sospese.map(s => (
          <Modulo key={s.id} azione={risolviPartenza} className="partenza" avviso="">
            <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="risposta" value={s.id} />
            <span><strong>{s.nominativo}</strong><small>{s.motivi}</small></span>
            <select name="presenza" defaultValue={proposta(s, presenti)} aria-label={`A chi si riferisce la partenza di ${s.nominativo}`}><option value="">È partito…</option>{presenti.map(x => <option key={x.id} value={x.id}>{x.nominativo} (arrivo {dataOra(x.arrivo)})</option>)}</select>
            <input type="datetime-local" name="ora" defaultValue={perInput(s.partenza)} aria-label="Ora di partenza" />
            <button name="cosa" value="abbina">Abbina</button><button name="cosa" value="ignora">Ignora</button>
          </Modulo>))}
      </section>)}
    <div className="strumenti solo-schermo">
      <input type="search" placeholder="Cerca nominativo, cellulare, ente" aria-label="Cerca" value={cerca} onChange={e => setCerca(e.target.value)} />
      <select className="ordina" aria-label="Ordina l'elenco" value={ordine} onChange={e => setOrdine(e.target.value)}><option value="liberi">Prima i liberi</option><option value="alfabetico">Alfabetico</option><option value="arrivo">Ordine di arrivo</option></select>
      {!bloccato && !scelti && <button className="solo-pc" onClick={() => setScelti([])}>Segna partiti</button>}
      {!bloccato && <button className="primario" onClick={() => setAperta('nuova')}>Aggiungi soccorritore</button>}
    </div>
    {scelti && !bloccato && <Modulo azione={segnaPartiti} fatto={() => setScelti(null)} className="scheda segna-partiti solo-schermo" avviso=""
      conferma={`Segnare ${daSegnare.length === 1 ? 'partita 1 persona' : `partite ${daSegnare.length} persone`}?\n\n${daSegnare.map(r => r.nominativo).join('\n')}`}>
      <input type="hidden" name="ricerca_id" value={ricercaId} />{daSegnare.map(r => <input key={r.id} type="hidden" name="id" value={r.id} />)}
      <span><strong>Chi è partito?</strong><small>Spunta le persone nell&apos;elenco: {daSegnare.length === 1 ? '1 scelta' : `${daSegnare.length} scelte`}.</small></span>
      <label className="scelta-tutti"><input type="checkbox" checked={tutti} disabled={!inVista.length} onChange={e => spunta(inVista.map(r => r.id), e.target.checked)} /> Tutti quelli in vista ({inVista.length})</label>
      <label>Ora di partenza <input type="datetime-local" name="ora" defaultValue={ora} required /></label>
      <button className="primario" disabled={!daSegnare.length}>Segna partiti ({daSegnare.length})</button>
      <button type="button" onClick={() => setScelti(null)}>Annulla</button>
    </Modulo>}
    <div className="scorri"><table className="gestionale schede">
      <thead><tr><th>N°</th><th>Cognome nome (grado)</th><th>Ente / Amministrazione</th><th>Specializzazione / Ruolo</th><th>Provenienza</th><th>Cellulare</th><th>Ora arrivo</th><th>Ora partenza</th><th className="solo-schermo"></th></tr></thead>
      <tbody>{viste.map(r => (
        <tr key={r.id} className={`${r.da_controllare ? 'controllare' : ''} ${r.partenza ? 'partito' : ''} ${scelti?.includes(r.id) && ucl(r) ? 'scelto' : ''}`}>
          <td className="num di-troppo">{r.n}</td>
          <td><strong>{r.nominativo}</strong>{r.grado && ` (${r.grado})`}{segnali && !r.partenza && <span className={`solo-schermo segnale ${segnali[r.id] === 0 ? 'vivo' : ''}`}>{segnali[r.id] === 0 ? '📍 posizione attiva' : r.id in segnali ? `📍 ferma da ${segnali[r.id]} min` : 'senza posizione'}</span>}{r.motivi && <small className="solo-schermo">{r.motivi}</small>}{diChi.has(r.id) && <span className="solo-schermo impegno">
            <span className={`targa ${fuori(r) ? (oltre(r) ? 'oltre' : 'battuta') : 'assegnato'}`}>{fuori(r) && <i aria-hidden="true" />}{fuori(r) ? 'In battuta' : 'Assegnato'} · {nomeSquadra(diChi.get(r.id)!)}</span>
            {fuori(r) && <small>da {durata(oreBattuta(diChi.get(r.id)!, adesso))}{r.partenza && ', ma ha registrato la partenza'}</small>}</span>}</td>
          <td data-t="Ente">{r.ente}</td><td data-t="Specializzazione"><span className="spec"><Icona di={r.specializzazione} lato={24} />{r.specializzazione}</span></td><td data-t="Provenienza">{r.provenienza}</td><td data-t="Cellulare" className="num">{r.cellulare}</td>
          <td data-t="Arrivo" className="num">{oraBreve(r.arrivo, giorno)}</td><td data-t="Partenza" className="num">{oraBreve(r.partenza, giorno)}</td>
          <td className="solo-schermo">{!bloccato && scelti ? ucl(r) && <label className="spunta"><input type="checkbox" checked={scelti.includes(r.id)} onChange={e => spunta([r.id], e.target.checked)} aria-label={`${r.nominativo} è partito`} /> Partito</label> : !bloccato && <button onClick={() => setAperta(r)} aria-label={`Modifica ${r.nominativo}`}>Modifica</button>}</td>
        </tr>))}
        {!viste.length && <tr><td colSpan={9} className="vuoto">{righe.length ? 'Nessun nominativo corrisponde al filtro.' : 'Nessun soccorritore in questo turno. Assegna le registrazioni in attesa da Gestione ricerca, oppure aggiungine uno a mano.'}</td></tr>}
      </tbody></table></div>
    <dialog ref={finestra} onClose={() => setAperta(null)} aria-label="Dati soccorritore">
      {aperta && <>
        <Modulo key={p?.id ?? 'nuova'} azione={salvaPresenza} fatto={() => setAperta(null)}>
          <h2>{p ? p.nominativo : 'Nuovo soccorritore'}</h2>
          {p?.motivi && <p className="avviso">Da controllare: {p.motivi}. Salvando, la segnalazione viene chiusa.</p>}
          <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={p?.id ?? ''} />
          <div className="campi">
            <label className="largo">Cognome e nome <input name="nominativo" defaultValue={p?.nominativo} required /></label>
            <label>Grado (solo VV.F.) <input name="grado" defaultValue={p?.grado ?? ''} /></label>
            <label>Cellulare <input name="cellulare" type="tel" defaultValue={p?.cellulare ?? ''} /></label>
            <label>Ente {scelta('ente', enti, p?.ente)}</label>
            <label>Specializzazione {scelta('specializzazione', spec, p?.specializzazione)}</label>
            <label className="largo">Provenienza <input name="provenienza" defaultValue={p?.provenienza ?? ''} /></label>
            <label>Arrivo <input type="datetime-local" name="arrivo" defaultValue={p ? perInput(p.arrivo) : ora} required /></label>
            <label>Partenza <input type="datetime-local" name="partenza" defaultValue={perInput(p?.partenza)} /></label>
          </div>
          <button className="primario">Salva</button> <button type="button" onClick={() => setAperta(null)}>Annulla</button>
        </Modulo>
        {p && ucl(p) && <Modulo azione={faiUscire} fatto={() => setAperta(null)} avviso="" className="lascia-ucl" conferma={`Confermi che ${p.nominativo} lascia l'UCL adesso e torna in sede (fine intervento)?`}>
          <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={p.id} />
          <button>Lascia l'UCL ora: fine intervento, rientra in sede</button>
          <small>Registra la partenza con data e ora di adesso. Non riguarda l'uscita in battuta.</small>
        </Modulo>}
        {p && <Modulo azione={togliPresenza} fatto={() => setAperta(null)} conferma={`Togliere ${p.nominativo} da questa ricerca? Sparirà dall'elenco e dai contatori, senza risultare rientrato in sede. Se sono aperte altre ricerche, tornerà tra le registrazioni in attesa.`}>
          <input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="id" value={p.id} />
          <button className="testo">Togli da questa ricerca</button>
        </Modulo>}
      </>}
    </dialog>
  </>);
}
