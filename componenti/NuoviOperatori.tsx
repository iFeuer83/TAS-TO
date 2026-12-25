'use client';
import { useState } from 'react';
import { salvaOperatori } from '@/app/azioni';
import { chiaveNome, leggiNome, type Lettura } from '@/lib/nomi';
import Modulo from './Modulo';

type Voce = Lettura & { id?: number };
export default function NuoviOperatori({ operatori }: { operatori: { id: number; nome: string }[] }) {
  const [testo, setTesto] = useState('');
  const [voci, setVoci] = useState<Voce[] | null>(null);
  const chiudi = () => { setVoci(null); setTesto(''); };
  const righe = testo.split(/[\n,;\t]+/).map(x => x.trim()).filter(Boolean);
  if (!voci) return <div>
    <label>Aggiungi, uno per riga <textarea rows={4} value={testo} onChange={e => setTesto(e.target.value)} placeholder={'Rossi Mario\nLuca Bianchi'} /></label>
    <p className="comandi"><button type="button" className="primario" disabled={!righe.length} onClick={() => setVoci(righe.map(leggiNome))}>Aggiungi</button>
      {operatori.length > 0 && <button type="button" onClick={() => setVoci(operatori.map(o => ({ ...leggiNome(o.nome), id: o.id })))}>Ricontrolla cognomi e nomi</button>}</p></div>;
  const dubbi = voci.filter(v => !v.esito), certi = voci.filter(v => v.esito), girati = certi.filter(v => v.esito !== v.scritto.toUpperCase());
  const chiavi = voci.map(v => chiaveNome(v.scritto)), presenti = new Set(voci[0].id ? [] : operatori.map(o => chiaveNome(o.nome)));
  const doppi = voci.filter((_, i) => presenti.has(chiavi[i]) || chiavi.indexOf(chiavi[i]) !== i);
  const campo = (v: Voce) => `v${voci.indexOf(v)}`;
  return <Modulo azione={salvaOperatori} fatto={chiudi} avviso="">
    <input type="hidden" name="quanti" value={voci.length} />
    {voci.map((v, i) => <input key={i} type="hidden" name={`id${i}`} value={v.id ?? ''} />)}
    {certi.map(v => <input key={campo(v)} type="hidden" name={campo(v)} value={v.esito!} />)}
    {dubbi.length > 0 && <><h3>Qual è il cognome? <span className="conta">{dubbi.length}</span></h3><p className="nota">Scegli la forma giusta, con il cognome per primo.</p>
      {dubbi.map(v => <div key={campo(v)} className="dubbio">{v.scelte.length ? <><span>{v.scritto}</span><div className="scelta">{v.scelte.map(s => <label key={s}><input type="radio" name={campo(v)} value={s} required /> {s}</label>)}</div></>
        : <label>Manca il nome o il cognome <input name={campo(v)} defaultValue={v.scritto} required pattern=".*\S\s+\S.*" title="Scrivi cognome e nome" /></label>}</div>)}</>}
    {girati.length > 0 && <><h3>Riordinati, cognome per primo</h3><ul className="riordinati">{girati.map(v => <li key={campo(v)}>{v.scritto} <span aria-hidden="true">→</span> <strong>{v.esito}</strong></li>)}</ul></>}
    {doppi.length > 0 && <><h3>Doppioni</h3><p>{doppi.map(v => v.esito ?? v.scritto).join(', ')}: {doppi.length === 1 ? 'resta' : 'restano'} nell&apos;elenco una volta sola.</p></>}
    <p>{certi.length - girati.length > 0 && `${certi.length - girati.length} già in ordine. `}{voci.length} nominativi in tutto.</p>
    <p className="comandi"><button className="primario">Conferma</button> <button type="button" onClick={() => setVoci(null)}>Indietro</button></p></Modulo>;
}
