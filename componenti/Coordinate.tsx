'use client';
import { useState } from 'react';
import { FORMATI, formati, formatoDi, leggiCoordinate, salvabile } from '@/lib/coordinate';

export function Copia({ testo, cosa }: { testo: string; cosa: string }) {
  const [stato, setStato] = useState('Copia');
  async function copia() {
    try { await navigator.clipboard.writeText(testo); setStato('Copiato'); } catch { setStato('Non riuscito'); }
    setTimeout(() => setStato('Copia'), 1800);
  }
  return <button type="button" className="copia" disabled={!testo} onClick={copia} aria-label={`Copia ${cosa}`}>{stato}</button>;
}

const SCHEMI = [['__._____°'], ['__°', " __'", ' __.___"'], ['__°', " __._____'"]];
/** Sotto al campo in uso resta lo schema del formato, che si riempie man mano che si scrive. */
function Guida({ formato, testo }: { formato: number; testo: string }) {
  const s = testo.includes('.') ? testo.replace(/,/g, ' ') : testo.replace(/,(?=\d)/g, '.'), numeri = s.match(/\d+(\.\d*)?/g) ?? [], schema = SCHEMI[formato];
  if (formato === 0 && (/^\s*U/i.test(testo) || (numeri[0]?.length ?? 0) >= 6)) return <small className="guida">UTM: fuso, est di 6 cifre, nord di 7 cifre (32T 396000 4992000)</small>;
  const meta = (da: number, lettera: string) => <span>{schema.map((vuoto, k) => {
    const v = numeri[da + k];
    return <span key={k}>{v === undefined ? vuoto : <b>{k ? ' ' : ''}{v}{vuoto.slice(-1) === '_' ? '' : vuoto.trim().slice(-1)}</b>}</span>;
  })} {lettera}</span>;
  return <small className="guida" aria-hidden="true">Latitudine {meta(0, 'N')} · Longitudine {meta(schema.length, 'E')}</small>;
}

/** Tre formati dello stesso punto: se ne scrive uno, gli altri si compilano. */
export default function CampoCoordinate({ nome, valore, titolo, obbligatorie, spente }: { nome: string; valore?: string | null; titolo: string; obbligatorie?: boolean; spente?: boolean }) {
  const inizio = leggiCoordinate(valore);
  const [campi, setCampi] = useState<string[]>(inizio ? formati(inizio) : [valore ?? '', '', '']);
  const [dato, setDato] = useState(salvabile(valore) ?? valore ?? '');
  // Il campo scritto dall'operatore si distingue da quelli calcolati.
  const [scritto, setScritto] = useState(formatoDi(valore));
  const punto = leggiCoordinate(dato);
  const [attivo, setAttivo] = useState(-1);
  function scrivi(i: number, testo: string) {
    const p = leggiCoordinate(testo), altri = p ? formati(p) : ['', '', ''];
    setCampi(altri.map((x, k) => (k === i ? testo : x)));
    setDato(salvabile(testo) ?? testo.trim());
    setScritto(i);
  }
  return <div className="coordinate intero" role="group" aria-label={titolo}><span className="etichetta-campo">{titolo}</span>
    {!spente && <input type="hidden" name={nome} value={dato} />}
    <div>{FORMATI.map(([n, esempio], i) => <div key={n}><label>{n}{punto && i === scritto && <b> (inserito)</b>} <input className={!punto ? '' : i === scritto ? 'immesso' : 'convertito'} value={campi[i]} placeholder={esempio} disabled={spente} required={obbligatorie && !spente && i === 0} autoComplete="off" onChange={e => scrivi(i, e.target.value)} onFocus={() => setAttivo(i)} onBlur={() => { setAttivo(-1); if (punto) setCampi(formati(punto)); }} /></label><Copia testo={punto ? formati(punto)[i] : ''} cosa={n.toLowerCase()} />{attivo === i && <Guida formato={i} testo={campi[i]} />}</div>)}</div>
    {dato && !punto && !spente && <p className="nota">Coordinate non ancora complete. Scrivi latitudine e longitudine in uno dei tre campi.</p>}</div>;
}

/** Coordinate gia' salvate, da leggere e copiare. Quelle in altri formati restano come sono state scritte. */
export function MostraCoordinate({ valore, tutte }: { valore: string | null; tutte?: boolean }) {
  if (!valore) return null;
  // Nelle tabelle due formati: sempre quello scritto dall'operatore, in evidenza, e uno convertito.
  const p = leggiCoordinate(valore), f = formatoDi(valore), quali = !p ? [0] : tutte ? [0, 1, 2] : f ? [0, f] : [0, 1], voci = p ? formati(p) : [valore];
  return <span className="mostra-coordinate">{quali.map(i => { const v = voci[i]; return <span key={i}><span className={!p ? '' : i === f ? 'immesso' : 'convertito'}>{v}</span> <span className="solo-schermo"><Copia testo={v} cosa={p ? FORMATI[i][0].toLowerCase() : 'coordinate'} /></span></span>; })}</span>;
}
