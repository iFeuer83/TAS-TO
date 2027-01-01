import ModuloSquadra from '@/componenti/ModuloSquadra';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { squadre } from '@/lib/dati';
import { contesto } from '@/lib/pagina';

export const dynamic = 'force-dynamic';

export default async function TuttiIModuli({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const elenco = await squadre(t, turni);
  return (<><Testata utente={utente} ricerca={r} attiva="stampe" turno={scelto} /><main>
    <p className="solo-schermo"><Stampa /></p>
    {elenco.map(s => <ModuloSquadra key={s.id} s={s} r={r} turni={turni} />)}
    {!elenco.length && <p className="vuoto">Nessuna squadra in questo turno.</p>}
  </main></>);
}
