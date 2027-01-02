import { redirect } from 'next/navigation';
import Aggiorna from '@/componenti/Aggiorna';
import CambioTurno from '@/componenti/CambioTurno';
import Testata from '@/componenti/Testata';
import { operatoriTas, presenti, telefoniPca } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Cambio({ params }: { params: Promise<{ id: string }> }) {
  const { utente, scrive, ricerca: r, turni } = await contesto(params);
  if (!scrive) redirect(`/ricerca/${r.id}`);
  const [qui, tas, telefoni] = await Promise.all([presenti(r.id), operatoriTas(), telefoniPca()]);
  return <><Testata utente={utente} ricerca={r} attiva="gestione" /><Aggiorna /><main><CambioTurno telefoni={telefoni} smonta={turni[turni.length - 1]} operatori={tas.map(o => o.nome)} admin={utente.ruolo === 'admin'} righe={qui} ricercaId={r.id} ora={perInput(adesso())} /></main></>;
}
