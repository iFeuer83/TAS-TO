'use client';
import { useState } from 'react';
import { nomiTurno, POSTAZIONI, type Postazioni } from '@/lib/postazioni';
import NuovoTas from './NuovoTas';
/**
 * Scelta dall'elenco tenuto dall'admin. Chi e' gia' nel turno resta, anche se poi viene tolto dall'elenco.
 * Con un solo operatore le due postazioni sono sue; dal secondo in poi si chiede chi sta dove.
 */
export default function OperatoriTas({ valore = null, posti, elenco, admin, obbligatorio }: { valore?: string | null; posti?: Postazioni; elenco: string[]; admin: boolean; obbligatorio?: boolean }) {
  const [scelti, setScelti] = useState(nomiTurno(valore));
  const [chi, setChi] = useState<Postazioni>({ op_gestionale: posti?.op_gestionale ?? null, op_global: posti?.op_global ?? null });
  const liberi = elenco.filter(n => !scelti.includes(n));
  const aggiungi = (n: string) => setScelti(v => v.includes(n) ? v : [...v, n]);
  const di = (k: keyof Postazioni) => scelti.length === 1 ? scelti[0] : scelti.includes(chi[k] ?? '') ? chi[k]! : '';
  return <div className="intero operatori"><label>Operatori TAS 2{obbligatorio && ' (obbligatorio)'}
    <select value="" required={obbligatorio && !scelti.length} onChange={e => aggiungi(e.target.value)} disabled={!liberi.length}>
      <option value="">{liberi.length ? scelti.length ? 'Aggiungi un altro operatore…' : 'Scegli operatore…' : elenco.length ? 'Tutti già inseriti' : 'Elenco vuoto: lo compila un admin in Impostazioni'}</option>{liberi.map(n => <option key={n}>{n}</option>)}</select></label>
    <input type="hidden" name="operatori_tas2" value={scelti.join(', ')} />
    {POSTAZIONI.map(([k]) => <input key={k} type="hidden" name={k} value={di(k)} />)}
    {scelti.length > 0 && <ul className="postazioni">{scelti.map(n => <li key={n}><strong>{n}</strong>
      {POSTAZIONI.map(([k, nome]) => scelti.length === 1 ? <span key={k} className="posto">{nome}</span>
        : <label key={k} className="posto"><input type="radio" name={`scelta_${k}`} value={n} checked={di(k) === n} required={obbligatorio} onChange={() => setChi({ ...chi, [k]: n })} /> {nome}</label>)}
      <button type="button" aria-label={`Togli ${n}`} onClick={() => setScelti(scelti.filter(x => x !== n))}>Togli</button></li>)}</ul>}
    {scelti.length > 1 && POSTAZIONI.some(([k]) => !di(k)) && <p className="avviso">Segna chi usa {POSTAZIONI.filter(([k]) => !di(k)).map(([k, n]) => k === 'op_gestionale' ? 'il gestionale' : n).join(' e chi usa ')}.</p>}
    <NuovoTas admin={admin} fatto={aggiungi} /></div>;
}
