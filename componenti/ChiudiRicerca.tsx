'use client';
import Link from 'next/link';
import { useState } from 'react';
import { chiudiRicerca } from '@/app/azioni';
import type { Ricerca } from '@/lib/dati';
import { CODICI, MOTIVI, type Chiusura } from '@/lib/esito';
import { perInput } from '@/lib/tempo';
import Modulo from './Modulo';

export default function ChiudiRicerca({ r, c, squadre, anno, ora, avviso }: { r: Ricerca; c: Chiusura; squadre: { id: number; nome: string }[]; anno: number; ora: string; avviso: string }) {
  const [motivo, setMotivo] = useState(c.motivo ?? '');
  const [chi, setChi] = useState(c.ritrovata_squadra ? 'squadra' : c.ritrovata_altri ? 'altri' : '');
  const [ignote, setIgnote] = useState(c.motivo === 'ritrovamento' && !c.ritrovata_dove);
  const scelte = (nome: string, voci: readonly (readonly [string, string])[], valore: string | undefined, cambia?: (v: string) => void, numerate = false) => (
    <div className="scelta">{voci.map(([k, t]) => <label key={k}><input type="radio" name={nome} value={k} required {...(cambia ? { checked: valore === k, onChange: () => cambia(k) } : { defaultChecked: valore === k })} />{numerate && <b className={`codice c${k}`}>{k}</b>} {t}</label>)}</div>);
  return (
    <Modulo azione={chiudiRicerca} className="scheda" avviso="" conferma={avviso ? `${avviso} Chiudere comunque la ricerca?` : 'Chiudere la ricerca?'}>
      <h2>Chiusura della ricerca</h2>
      {avviso && <p className="avviso">{avviso}</p>}
      <input type="hidden" name="id" value={r.id} />
      <div className="campi">
        <label>Numero relazione <input name="numero_relazione" defaultValue={r.numero_relazione ?? ''} className={r.numero_relazione ? '' : 'manca'} required /></label>
        <label>Anno <input name="anno_relazione" type="number" min={2000} max={2100} defaultValue={r.anno_relazione ?? anno} required /></label>
      </div>
      <h3>Perché si chiude?</h3>{scelte('motivo', MOTIVI, motivo, setMotivo)}
      {motivo === 'ritrovamento' && <>
        <h3>Condizioni della persona</h3>{scelte('codice', CODICI, c.codice === null ? undefined : String(c.codice), undefined, true)}
        <h3>Ritrovamento</h3>
        <div className="campi">
          <label>Data e ora <input type="datetime-local" name="ritrovata_il" defaultValue={perInput(c.ritrovata_il) || ora} required /></label>
          <label className="largo">Coordinate <input name="ritrovata_dove" defaultValue={c.ritrovata_dove ?? ''} placeholder="45.0703, 7.6869 oppure 32T 396600 4991700" required={!ignote} disabled={ignote} /></label>
          <label className="spunta"><input type="checkbox" checked={ignote} onChange={e => setIgnote(e.target.checked)} /> Non disponibili</label>
        </div>
        <h3>Chi l&apos;ha ritrovata?</h3>{scelte('chi', [['squadra', 'Una squadra partita dall\'UCL'], ['altri', 'Altre persone, non coinvolte nella ricerca']], chi, setChi)}
        <div className="campi">
          {chi === 'squadra' && (squadre.length ? <label className="largo">Squadra <select name="ritrovata_squadra" defaultValue={c.ritrovata_squadra ?? ''} required><option value="">Scegli…</option>{squadre.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label> : <p className="avviso largo">Nessuna squadra è uscita in questa ricerca.</p>)}
          {chi === 'altri' && <label className="largo">Chi <input name="ritrovata_altri" defaultValue={c.ritrovata_altri ?? ''} placeholder="Per esempio: escursionista, familiare, Carabinieri" required /></label>}
        </div></>}
      <label>Note{(motivo === 'sospensione' || motivo === 'altro') && ' (obbligatorie: spiega il motivo)'} <textarea name="note_chiusura" rows={4} defaultValue={c.note_chiusura ?? ''} required={motivo === 'sospensione' || motivo === 'altro'} /></label>
      <p className="comandi"><button className="primario">Chiudi ricerca</button> <Link className="bottone" href={`/ricerca/${r.id}`}>Annulla</Link></p>
    </Modulo>);
}
