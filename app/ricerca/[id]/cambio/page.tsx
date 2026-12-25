import { redirect } from 'next/navigation';
import CambioTurno from '@/componenti/CambioTurno';
import Testata from '@/componenti/Testata';
import { presenti } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Cambio({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r } = await contesto(params);
  if (r.stato === 'chiusa') redirect(`/ricerca/${r.id}`);
  return <><Testata utente={utente} ricerca={r} attiva="gestione" /><main><CambioTurno righe={await presenti(r.id)} ricercaId={r.id} ora={perInput(adesso())} /></main></>;
}
