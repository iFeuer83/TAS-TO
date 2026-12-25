import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import Icona from '@/componenti/Icona';
import Intestazione from '@/componenti/Intestazione';
import SceltaTurno from '@/componenti/SceltaTurno';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { elenco, voci, type Presenza } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
export const dynamic = 'force-dynamic';
export default async function RiepilogoTurno({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const [righe, v] = await Promise.all([elenco(t, turni), voci()]);
  const tabella = (titolo: string, k: 'ente' | 'specializzazione', nomi: string[]) => {
    const n = (x: string | null) => righe.filter((p: Presenza) => p[k] === x).length;
    // Le voci vuote restano visibili: il totale deve sempre tornare.
    const extra = [...new Set(righe.map(p => p[k]))].filter(x => !x || !nomi.includes(x));
    return <section className="scheda conteggi"><h2>{titolo}</h2><ul>{[...nomi, ...extra].map(x => <li key={x ?? '-'} className={n(x) ? '' : 'zero'}>{k === 'specializzazione' && <Icona di={x} lato={26} />}<span>{x ?? 'Non indicato'}</span><strong>{n(x)}</strong></li>)}</ul><p className="totale">Totale <strong>{righe.length}</strong></p></section>;
  };
  return (<><Testata utente={utente} ricerca={r} attiva="turno" turno={scelto} /><Aggiorna /><main className="ampio">
    <div className="intestazione"><Intestazione titolo="Riepilogo turno" r={r} t={t}>
      <dl className="responsabili"><div><dt>Turno di servizio</dt><dd>{t.turno_servizio}</dd></div><div><dt>Funzionario di servizio</dt><dd>{t.funzionario}</dd></div><div><dt>Capo turno</dt><dd>{t.capo_turno}</dd></div><div><dt>Operatori TAS 2</dt><dd>{t.operatori_tas2}</dd></div></dl></Intestazione></div>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}/turno`} />
    <p className="solo-schermo"><Stampa />{r.stato === 'aperta' && <> <Link className="bottone" href={`/ricerca/${r.id}?turno=${t.id}`}>Modifica dati del turno</Link></>}</p>
    {tabella('Elenco soccorritori', 'ente', v.enti)}{tabella('Elenco specializzazioni', 'specializzazione', v.spec)}
  </main></>);
}
