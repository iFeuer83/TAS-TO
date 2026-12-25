'use client';
import { useState } from 'react';
import { FORMATI, formati, leggiCoordinate, salvabile } from '@/lib/coordinate';

export function Copia({ testo, cosa }: { testo: string; cosa: string }) {
  const [stato, setStato] = useState('Copia');
  async function copia() {
    try { await navigator.clipboard.writeText(testo); setStato('Copiato'); } catch { setStato('Non riuscito'); }
    setTimeout(() => setStato('Copia'), 1800);
  }
  return <button type="button" className="copia" disabled={!testo} onClick={copia} aria-label={`Copia ${cosa}`}>{stato}</button>;
}

/** Tre formati dello stesso punto: se ne scrive uno, gli altri si compilano. */
export default function CampoCoordinate({ nome, valore, titolo, obbligatorie, spente }: { nome: string; valore?: string | null; titolo: string; obbligatorie?: boolean; spente?: boolean }) {
  const inizio = leggiCoordinate(valore);
  const [campi, setCampi] = useState<string[]>(inizio ? formati(inizio) : [valore ?? '', '', '']);
  const [dato, setDato] = useState(inizio ? salvabile(inizio) : valore ?? '');
  const punto = leggiCoordinate(dato);
  function scrivi(i: number, testo: string) {
    const p = leggiCoordinate(testo), altri = p ? formati(p) : ['', '', ''];
    setCampi(altri.map((x, k) => (k === i ? testo : x)));
    setDato(p ? salvabile(p) : testo.trim());
  }
  return <div className="coordinate intero" role="group" aria-label={titolo}><span className="etichetta-campo">{titolo}</span>
    {!spente && <input type="hidden" name={nome} value={dato} />}
    <div>{FORMATI.map(([n, esempio], i) => <div key={n}><label>{n} <input value={campi[i]} placeholder={esempio} disabled={spente} required={obbligatorie && !spente && i === 0} autoComplete="off" onChange={e => scrivi(i, e.target.value)} onBlur={() => punto && setCampi(formati(punto))} /></label><Copia testo={punto ? formati(punto)[i] : ''} cosa={n.toLowerCase()} /></div>)}</div>
    {dato && !punto && !spente && <p className="nota">Coordinate non ancora complete. Scrivi latitudine e longitudine in uno dei tre campi.</p>}</div>;
}

/** Coordinate gia' salvate, da leggere e copiare. Quelle in altri formati restano come sono state scritte. */
export function MostraCoordinate({ valore, tutte }: { valore: string | null; tutte?: boolean }) {
  if (!valore) return null;
  const p = leggiCoordinate(valore), voci = p ? (tutte ? formati(p) : formati(p).slice(0, 2)) : [valore];
  return <span className="mostra-coordinate">{voci.map((v, i) => <span key={v}>{v} <span className="solo-schermo"><Copia testo={v} cosa={p ? FORMATI[i][0].toLowerCase() : 'coordinate'} /></span></span>)}</span>;
}
