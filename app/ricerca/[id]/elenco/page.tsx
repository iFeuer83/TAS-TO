import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import Elenco from '@/componenti/Elenco';
import Intestazione from '@/componenti/Intestazione';
import SceltaTurno from '@/componenti/SceltaTurno';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { elenco, inAttesa, partenzeSospese, presenti, squadreAttive, voci } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { localizzazione, posizioni } from '@/lib/posizioni';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function PaginaElenco({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, scrive, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const chiusa = r.stato === 'chiusa';
  const [righe, qui, sospese, attesa, v, attive] = await Promise.all([elenco(t, turni), presenti(r.id), r.prova ? [] : partenzeSospese(), inAttesa(r.prova), voci(), squadreAttive(r.id)]);
  // Il segnale di posizione c'e' solo a localizzazione accesa e ricerca aperta.
  const segnali = !chiusa && await localizzazione() ? Object.fromEntries((await posizioni(r.id)).collegati.filter(c => c.lat !== null).map(c => [c.id, c.inDiretta && c.minuti! <= 15 ? 0 : c.minuti!])) : null;
  return (<><Testata utente={utente} ricerca={r} attiva="elenco" turno={scelto} /><Aggiorna /><main className="ampio">
    <Elenco segnali={segnali} righe={righe} presenti={qui} sospese={sospese} ricercaId={r.id} giorno={t.inizio} ora={perInput(adesso())} adesso={adesso()} attive={attive} bloccato={!scrive} enti={v.enti} spec={v.spec} dati={<>
      <Intestazione titolo="Elenco soccorritori" r={r} t={t} />
    </>} comandi={<>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}/elenco`} />
    <p className="solo-schermo"><Stampa /> <a className="bottone" href={`/ricerca/${r.id}/csv?turno=${t.id}`}>Esporta per Excel</a>
      {scrive && attesa.length > 0 && <> <Link className="bottone attesa" href={`/ricerca/${r.id}`}>{attesa.length} registrazioni in attesa</Link></>}</p>
    </>} />
  </main></>);
}
