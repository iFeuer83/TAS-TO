import Aggiorna from '@/componenti/Aggiorna';
import Intestazione from '@/componenti/Intestazione';
import SceltaTurno from '@/componenti/SceltaTurno';
import Squadre from '@/componenti/Squadre';
import Testata from '@/componenti/Testata';
import { missioni, presenti, squadre, squadreAttive } from '@/lib/dati';
import { leggi } from '@/lib/db';
import { contesto } from '@/lib/pagina';
import { adesso } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function PaginaSquadre({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const [elenco, qui, attive, miss, n] = await Promise.all([squadre(t, turni), presenti(r.id), squadreAttive(r.id), missioni(r.id),
    leggi<{ tipo: string; n: number }>('SELECT tipo, MAX(CAST(numero AS INTEGER)) n FROM squadre WHERE ricerca_id = ? GROUP BY tipo', [r.id])]);
  const occupati = new Set(attive.flatMap(s => s.componenti.map(c => c.presenza_id)));
  return (<><Testata utente={utente} ricerca={r} attiva="squadre" turno={scelto} /><Aggiorna /><main className="ampio">
    <div className="intestazione"><Intestazione titolo="Composizione squadre" r={r} t={t} /></div>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}/squadre`} />
    <Squadre squadre={elenco} missioni={miss} liberi={qui.filter(p => !occupati.has(p.id))} numeri={Object.fromEntries(n.map(x => [x.tipo, Number(x.n) || 0]))} ricercaId={r.id} turnoId={t.id} giorno={t.inizio} adesso={adesso()} bloccato={r.stato === 'chiusa'} />
  </main></>);
}
