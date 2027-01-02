import { redirect } from 'next/navigation';
import Aggiorna from '@/componenti/Aggiorna';
import CambioTurno from '@/componenti/CambioTurno';
import Testata from '@/componenti/Testata';
import { operatoriTas, presenti } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Cambio({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r, turni } = await contesto(params);
  if (r.stato === 'chiusa') redirect(`/ricerca/${r.id}`);
  const [qui, tas] = await Promise.all([presenti(r.id), operatoriTas()]);
  return <><Testata utente={utente} ricerca={r} attiva="gestione" /><Aggiorna /><main><CambioTurno smonta={turni[turni.length - 1]} operatori={tas.map(o => o.nome)} admin={utente.ruolo === 'admin'} righe={qui} ricercaId={r.id} ora={perInput(adesso())} /></main></>;
}
