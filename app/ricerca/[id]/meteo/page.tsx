import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import Meteo from '@/componenti/Meteo';
import Testata from '@/componenti/Testata';
import { squadreAttive } from '@/lib/dati';
import { luogo } from '@/lib/luogo';
import { contesto } from '@/lib/pagina';
import { eFuori } from '@/lib/squadre';
export const dynamic = 'force-dynamic';
export default async function PaginaMeteo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, scelto } = await contesto(params, searchParams);
  const p = luogo(r), fuori = (await squadreAttive(r.id)).filter(eFuori).length;
  return (<><Testata utente={utente} ricerca={r} attiva="meteo" turno={scelto} /><Aggiorna /><main className="ampio">
    <div className="intestazione"><h1>Meteo e luce, {r.comune}</h1>
      <p>{p?.preciso ? `Calcolato sul punto ${p.lat}, ${p.lon}.` : 'Calcolato sul centro del comune: se cercate in quota o lontano dal paese, le condizioni possono essere molto diverse.'}
        {r.stato === 'aperta' && !p?.preciso && <> <Link href={`/ricerca/${r.id}#relazione`}>Inserisci le coordinate della zona</Link></>}</p>
      <p className="nota">Previsioni automatiche <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0). Non sostituiscono le allerte ufficiali: consulta <a href="https://www.arpa.piemonte.it/temi/meteo" target="_blank" rel="noreferrer">Arpa Piemonte</a>.</p></div>
    {p ? <Meteo luogo={{ lat: p.lat, lon: p.lon }} fuori={fuori} /> : <p className="scheda avviso">Per questo comune mancano le coordinate: inseriscile in Gestione ricerca.</p>}
  </main></>);
}
