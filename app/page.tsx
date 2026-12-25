import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import { Scena } from '@/componenti/Icona';
import NuovaRicerca from '@/componenti/NuovaRicerca';
import Testata from '@/componenti/Testata';
import { richiediUtente } from '@/lib/auth';
import { inAttesa, ricerche } from '@/lib/dati';
import { adesso, dataOra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const utente = await richiediUtente();
  const [tutte, attesa] = await Promise.all([ricerche(), inAttesa()]);
  const gruppo = (stato: string, titolo: string) => {
    const r = tutte.filter(x => x.stato === stato);
    return r.length > 0 && <section className="scheda"><h2>{titolo}</h2><ul className="ricerche">{r.map(x => (
      <li key={x.id}><Link href={`/ricerca/${x.id}${stato === 'chiusa' ? '/elenco' : ''}`}><strong>{x.comune}{x.localita && `, ${x.localita}`}</strong>
        <span>dal {dataOra(x.inizio)}</span><span>{x.presenti} presenti</span>
        <span><i className={`led ${x.numero_relazione ? 'verde' : 'manca'}`} /> {x.numero_relazione ? `Relazione ${x.numero_relazione}/${x.anno_relazione}` : 'N. relazione mancante'}</span></Link></li>))}</ul></section>;
  };
  return (<><Testata utente={utente} /><Aggiorna /><Scena /><main>
    {attesa.length > 0 && <p className="avviso"><strong>{attesa.length} registrazioni in attesa.</strong> Apri una ricerca, o creane una nuova, per assegnarle.</p>}
    {gruppo('aperta', 'Ricerche aperte')}
    <NuovaRicerca ricerche={tutte} ora={perInput(adesso())} />
    {gruppo('chiusa', 'Archivio')}
  </main></>);
}
