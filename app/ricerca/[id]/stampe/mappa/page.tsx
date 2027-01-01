import Intestazione from '@/componenti/Intestazione';
import Mappa from '@/componenti/Mappa';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { datiMappa } from '@/lib/mappa';
import { contesto } from '@/lib/pagina';
import { adesso, dataOra } from '@/lib/tempo';

export const dynamic = 'force-dynamic';

export default async function StampaMappa({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turno: t, scelto } = await contesto(params, searchParams);
  const { global, mappa } = await datiMappa(r);
  return (<><Testata utente={utente} ricerca={r} attiva="stampe" turno={scelto} /><main className="ampio">
    <p className="solo-schermo"><Stampa /></p>
    <p className="nota solo-schermo">Accendi, spegni e inquadra la mappa come la vuoi sul foglio (A4 orizzontale). Aspetta che lo sfondo sia caricato prima di stampare.</p>
    <div className="intestazione"><Intestazione titolo="Mappa operativa" r={r} t={t} /></div>
    <div className="foglio-mappa"><Mappa foglio {...mappa} /></div>
    <p className="piede-mappa">Situazione del {dataOra(adesso())} · coordinate WGS 84{global && ` · zone da Global Mapper: ${global.file}, salvato il ${dataOra(global.salvato)}`}</p>
  </main></>);
}
