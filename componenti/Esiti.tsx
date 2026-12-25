import { MostraCoordinate } from './Coordinate';
import type { ChiusuraStorica } from '@/lib/dati';
import { nomeCodice, nomeMotivo } from '@/lib/esito';
import { dataOra } from '@/lib/tempo';
function Esito({ c }: { c: ChiusuraStorica }) {
  return <><dl>
    <div><dt>Chiusa il</dt><dd>{dataOra(c.chiusa_il)}{c.chiusa_da && ` da ${c.chiusa_da}`}</dd></div><div><dt>Motivo</dt><dd>{nomeMotivo(c.motivo) || 'non indicato'}</dd></div>
    {c.motivo === 'ritrovamento' && <><div><dt>Condizioni</dt><dd>{nomeCodice(c.codice)}</dd></div><div><dt>Ritrovata il</dt><dd>{dataOra(c.ritrovata_il)}</dd></div><div><dt>Coordinate</dt><dd>{c.ritrovata_dove ? <MostraCoordinate valore={c.ritrovata_dove} tutte /> : 'non disponibili'}</dd></div><div><dt>Ritrovata da</dt><dd>{c.squadra ? `squadra ${c.squadra}` : c.ritrovata_altri}</dd></div></>}</dl>
    {c.note_chiusura && <p className="note-chiusura">{c.note_chiusura}</p>}
    {c.riaperta_il && <p className="riapertura">Riaperta il {dataOra(c.riaperta_il)}{c.riaperta_da && ` da ${c.riaperta_da}`}: <strong>{c.motivo_riapertura ?? 'motivo non indicato'}</strong></p>}</>;
}
/** L'esito valido e, sotto, le chiusure superate da una riapertura. */
export default function Esiti({ chiusure }: { chiusure: ChiusuraStorica[] }) {
  const valida = chiusure.find(c => !c.riaperta_il), prima = chiusure.filter(c => c !== valida);
  return <>{valida && <section className="scheda"><h2>Esito della ricerca</h2><Esito c={valida} /></section>}
    {prima.length > 0 && <details className="scheda"><summary>Chiusure precedenti ({prima.length})</summary>{prima.map(c => <div key={c.id} className="chiusura"><Esito c={c} /></div>)}</details>}</>;
}
