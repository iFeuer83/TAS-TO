'use client';
import { useRef, useState } from 'react';
import { FORMATI, formati, formatoDi, leggiCoordinate, salvabile, type Punto } from '@/lib/coordinate';

export function Copia({ testo, cosa }: { testo: string; cosa: string }) {
  const [stato, setStato] = useState('Copia');
  async function copia() {
    try { await navigator.clipboard.writeText(testo); setStato('Copiato'); } catch { setStato('Non riuscito'); }
    setTimeout(() => setStato('Copia'), 1800);
  }
  return <button type="button" className="copia" disabled={!testo} onClick={copia} aria-label={`Copia ${cosa}`}>{stato}</button>;
}

const NOMI_FORMATO = ['Gradi decimali', 'Gradi, primi e secondi', 'Gradi e primi decimali'];
const ESEMPIO = [['__._____°', '_._____°'], ['__° __\' __.___"', '_° __\' __.___"'], ["__° __._____'", "_° __._____'"]];
/** Cifre minime dopo i gradi perche' il punto sia utilizzabile. */
const MINIME = [4, 4, 4];

/** Mette da solo gradi, punti e apici tra le cifre. La longitudine italiana ha una cifra (6-9) o due (07, 10-18). */
function maschera(cifre: string, formato: number, lon: boolean) {
  const gradi = lon && cifre[0] >= '2' ? 1 : 2;
  const parti: [number, string][] = formato === 0 ? [[gradi, '.'], [5, '°']]
    : formato === 1 ? [[gradi, '° '], [2, "' "], [2, '.'], [3, '"']] : [[gradi, '° '], [2, '.'], [5, "'"]];
  let testo = '', i = 0;
  for (const [n, segno] of parti) {
    const pezzo = cifre.slice(i, i + n);
    testo += pezzo; i += pezzo.length;
    if (pezzo.length < n) break;
    testo += segno;
  }
  return { testo, piena: i === parti.reduce((a, [n]) => a + n, 0), basta: i >= gradi + MINIME[formato] };
}
const soloCifre = (x: string) => x.replace(/\D/g, '');
/** Le due caselle a partire da un punto gia' noto. */
const caselle = (p: Punto, formato: number) => formati(p)[formato].split(' N, ').map(x => x.replace(/ E$/, ''));

/** Latitudine e longitudine separate, nel formato scelto; gli altri due si calcolano. */
export default function CampoCoordinate({ nome, valore, titolo, obbligatorie, spente, compatto }: { nome: string; valore?: string | null; titolo: string; obbligatorie?: boolean; spente?: boolean; compatto?: boolean }) {
  const inizio = leggiCoordinate(valore);
  const [formato, setFormato] = useState(formatoDi(valore));
  const [campi, setCampi] = useState<string[]>(inizio ? caselle(inizio, formatoDi(valore)) : ['', '']);
  const [dato, setDato] = useState(salvabile(valore) ?? valore ?? '');
  const [incollate, setIncollate] = useState(inizio ? '' : valore ?? '');
  const lonRef = useRef<HTMLInputElement>(null);
  const punto = leggiCoordinate(dato);

  function scrivi(i: number, el: HTMLInputElement, cancella: boolean) {
    const prima = soloCifre(el.value.slice(0, el.selectionStart ?? el.value.length)).length;
    const inFondo = el.selectionStart === el.value.length;
    const m = maschera(soloCifre(el.value), formato, i === 1);
    const testo = cancella ? m.testo.replace(/\D+$/, '') : m.testo;
    const nuovi = campi.map((x, k) => (k === i ? testo : x));
    setCampi(nuovi); setIncollate('');
    const pronte = nuovi.map((x, k) => maschera(soloCifre(x), formato, k === 1));
    const intero = `${pronte[0].testo} N, ${pronte[1].testo} E`;
    // Incompleto: si tiene un testo che non puo' essere scambiato per un punto.
    setDato(!nuovi.join('') ? '' : (pronte.every(x => x.basta) && salvabile(intero)) || `incomplete: ${nuovi.join(' / ')}`);
    if (!inFondo) requestAnimationFrame(() => {
      let pos = 0, n = 0;
      while (pos < testo.length && n < prima) if (/\d/.test(testo[pos++])) n++;
      el.setSelectionRange(pos, pos);
    });
    else if (i === 0 && m.piena && !cancella) lonRef.current?.focus();
  }
  function cambia(k: number) {
    setFormato(k);
    setCampi(punto ? caselle(punto, k) : ['', '']);
    if (!punto) setDato('');
  }
  function incolla(testo: string) {
    setIncollate(testo);
    const p = leggiCoordinate(testo), f = formatoDi(testo);
    setDato(p ? salvabile(testo)! : testo.trim());
    if (p) setFormato(f);
    setCampi(p ? caselle(p, f) : ['', '']);
  }

  return <div className={`coordinate intero ${compatto ? 'compatto' : ''}`} role="group" aria-label={titolo}><span className="etichetta-campo">{titolo}</span>
    {!spente && <input type="hidden" name={nome} value={dato} />}
    {compatto ? <select className="formati" aria-label={`Formato ${titolo}`} value={formato} disabled={spente} onChange={e => cambia(Number(e.target.value))}>{NOMI_FORMATO.map((n, k) => <option key={n} value={k}>{n}</option>)}</select>
      : <div className="formati">{NOMI_FORMATO.map((n, k) => <button type="button" key={n} aria-pressed={k === formato} disabled={spente} onClick={() => cambia(k)}>{n}</button>)}</div>}
    <div className="due">{['Latitudine', 'Longitudine'].map((n, i) => <label key={n}>{n}
      <span><input ref={i ? lonRef : undefined} inputMode="numeric" autoComplete="off" disabled={spente} required={obbligatorie && !spente} value={campi[i]} placeholder={ESEMPIO[formato][i]}
        onChange={e => scrivi(i, e.target, ((e.nativeEvent as InputEvent).inputType ?? '').startsWith('delete'))} /><b>{i ? 'E' : 'N'}</b></span></label>)}</div>
    <label className="incolla">{compatto ? '' : 'Oppure incolla coordinate già pronte (Google Maps, UTM…) '}<input placeholder={compatto ? 'Oppure incolla da Google Maps o UTM' : undefined} aria-label="Incolla coordinate" value={incollate} autoComplete="off" disabled={spente} onChange={e => incolla(e.target.value)} /></label>
    {punto && !spente && (compatto ? <details><summary>Altri formati e copia</summary><ul>{formati(punto).map((v, k) => <li key={k} className={k === formato ? 'immesso' : 'convertito'}><span><small>{NOMI_FORMATO[k]}</small>{v}</span><Copia testo={v} cosa={NOMI_FORMATO[k].toLowerCase()} /></li>)}</ul></details>
      : <ul>{formati(punto).map((v, k) => <li key={k} className={k === formato ? 'immesso' : 'convertito'}><span><small>{NOMI_FORMATO[k]}</small>{v}</span><Copia testo={v} cosa={NOMI_FORMATO[k].toLowerCase()} /></li>)}</ul>)}
    {dato && !punto && !spente && <p className="nota">Coordinate non ancora complete o fuori dall&apos;Italia.</p>}</div>;
}

/** Coordinate gia' salvate, da leggere e copiare. Quelle in altri formati restano come sono state scritte. */
export function MostraCoordinate({ valore, tutte }: { valore: string | null; tutte?: boolean }) {
  if (!valore) return null;
  // Nelle tabelle due formati: sempre quello scritto dall'operatore, in evidenza, e uno convertito.
  const p = leggiCoordinate(valore), f = formatoDi(valore), quali = !p ? [0] : tutte ? [0, 1, 2] : f ? [0, f] : [0, 1], voci = p ? formati(p) : [valore];
  return <span className="mostra-coordinate">{quali.map(i => { const v = voci[i]; return <span key={i}><span className={!p ? '' : i === f ? 'immesso' : 'convertito'}>{v}</span> <span className="solo-schermo"><Copia testo={v} cosa={p ? FORMATI[i][0].toLowerCase() : 'coordinate'} /></span></span>; })}</span>;
}
