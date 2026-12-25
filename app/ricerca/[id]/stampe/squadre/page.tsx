import ModuloSquadra from '@/componenti/ModuloSquadra';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { squadre } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
export const dynamic = 'force-dynamic';
export default async function TuttiIModuli({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t } = await contesto(params, searchParams);
  return (<><Testata utente={utente} ricerca={r} attiva="stampe" /><main><p className="solo-schermo"><Stampa /></p>{(await squadre(t, turni)).map(s => <ModuloSquadra key={s.id} s={s} r={r} turni={turni} />)}</main></>);
}
