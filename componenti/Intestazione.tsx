import type { ReactNode } from 'react';
import type { Ricerca, Turno } from '@/lib/dati';
import { REPARTO } from '@/lib/esito';
import { dataOra } from '@/lib/tempo';
export default function Intestazione({ titolo, r, t, children }: { titolo: string; r: Ricerca; t: Turno; children?: ReactNode }) {
  return <>
    {/* Logo del Nucleo TAS: solo sul foglio stampato. */}
    <img className="logo-stampa" src="/logo.png" alt="Logo Nucleo TAS" width={72} height={72} />
    <p className="ministero">Dipartimento dei Vigili del Fuoco del Soccorso Pubblico e della Difesa Civile<br /><strong>{REPARTO}</strong></p>
    <h1>{titolo}</h1>
    <dl><div><dt>Località</dt><dd>{r.localita ? `${r.localita}, ` : ''}{r.comune}</dd></div>
      <div><dt>Turno TAS</dt><dd>{t.turno_tas}</dd></div><div><dt>Inizio</dt><dd>{dataOra(t.inizio)}</dd></div><div><dt>Fine</dt><dd>{dataOra(t.fine)}</dd></div>
      <div><dt>Telefono PCA</dt><dd>{t.telefono_pca}</dd></div><div><dt>UHF</dt><dd>{t.canale_uhf}</dd></div><div><dt>VHF</dt><dd>{t.canale_vhf}</dd></div></dl>
    {children}</>;
}
