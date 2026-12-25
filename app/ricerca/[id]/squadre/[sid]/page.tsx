import { notFound } from 'next/navigation';
import ModuloSquadra from '@/componenti/ModuloSquadra';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { squadra } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
export const dynamic = 'force-dynamic';
export default async function PaginaModulo({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { utente, ricerca: r, turni } = await contesto(params);
  const s = await squadra(Number((await params).sid) || 0, r.id);
  if (!s) notFound();
  return (<><Testata utente={utente} ricerca={r} attiva="squadre" /><main>
    <p className="solo-schermo"><Stampa /> <a className="bottone" href={`/ricerca/${r.id}/squadre?turno=${s.turno_id}`}>Torna alle squadre</a></p>
    <ModuloSquadra s={s} r={r} turni={turni} /></main></>);
}
