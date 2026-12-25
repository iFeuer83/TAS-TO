'use client';
import { useState } from 'react';
/** Scelta dall'elenco tenuto dall'admin. Chi e' gia' nel turno resta, anche se poi viene tolto dall'elenco. */
export default function OperatoriTas({ valore, elenco }: { valore: string | null; elenco: string[] }) {
  const [scelti, setScelti] = useState((valore ?? '').split(',').map(x => x.trim()).filter(Boolean));
  const liberi = elenco.filter(n => !scelti.includes(n));
  return <div className="intero operatori"><label>Operatori TAS 2
    <select value="" onChange={e => setScelti([...scelti, e.target.value])} disabled={!liberi.length}>
      <option value="">{liberi.length ? 'Aggiungi operatore…' : elenco.length ? 'Tutti già inseriti' : 'Elenco vuoto: lo compila un admin in Impostazioni'}</option>{liberi.map(n => <option key={n}>{n}</option>)}</select></label>
    <input type="hidden" name="operatori_tas2" value={scelti.join(', ')} />
    {scelti.length > 0 && <ul>{scelti.map(n => <li key={n}>{n} <button type="button" aria-label={`Togli ${n}`} onClick={() => setScelti(scelti.filter(x => x !== n))}>Togli</button></li>)}</ul>}</div>;
}
