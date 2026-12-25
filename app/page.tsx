import Link from 'next/link';
import { riapriRicerca } from './azioni';
import Aggiorna from '@/componenti/Aggiorna';
import Icona, { Scena } from '@/componenti/Icona';
import Modulo from '@/componenti/Modulo';
import NuovaRicerca from '@/componenti/NuovaRicerca';
import Testata from '@/componenti/Testata';
import { richiediUtente } from '@/lib/auth';
import { inAttesa, ricerche } from '@/lib/dati';
import { adesso, dataOra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const utente = await richiediUtente();
  const [tutte, attesa] = await Promise.all([ricerche(), inAttesa()]);
  const aperte = tutte.filter(x => x.stato === 'aperta'), chiuse = tutte.filter(x => x.stato === 'chiusa');
  const riga = (x: (typeof tutte)[number]) => (
    <li key={x.id}>
      <span><strong>{x.comune}{x.localita && `, ${x.localita}`}</strong><small>dal {dataOra(x.inizio)}{x.chiusa_il && ` al ${dataOra(x.chiusa_il)}`}</small></span>
      <span><i className={`led ${x.numero_relazione ? 'verde' : 'manca'}`} /> {x.numero_relazione ? `Relazione ${x.numero_relazione}/${x.anno_relazione}` : 'N. relazione mancante'}</span>
      <span>{x.stato === 'aperta' ? `${x.presenti} presenti su ${x.totale}` : `${x.totale} soccorritori`}, {x.squadre} squadre</span>
      <span className="comandi">{x.stato === 'aperta' ? <Link className="bottone primario" href={`/ricerca/${x.id}`}>Lavora su questa</Link> : <>
        <Link className="bottone" href={`/ricerca/${x.id}/elenco`}>Consulta</Link>
        {utente.ruolo === 'admin' && <Modulo azione={riapriRicerca} avviso="" className="tappa" conferma={`Riaprire la ricerca di ${x.comune}?`}><input type="hidden" name="id" value={x.id} /><button>Riapri</button></Modulo>}</>}</span>
    </li>);
  return (<><Testata utente={utente} /><Aggiorna /><Scena /><main>
    {attesa.length > 0 && <p className="avviso"><strong>{attesa.length} registrazioni in attesa.</strong> Per assegnarle serve una ricerca attiva: creane una nuova o apri quella in corso.</p>}
    {aperte.length ? <section className="scheda"><h2>{aperte.length === 1 ? 'Ricerca attiva' : 'Ricerche attive'}</h2><ul className="ricerche">{aperte.map(riga)}</ul></section>
      : <section className="scheda neutra"><Icona di="ucl" lato={84} /><div><h1>Nessuna ricerca attiva</h1><p>Creane una nuova{chiuse.length > 0 && ', oppure scegli una ricerca chiusa da consultare'}.</p></div></section>}
    <NuovaRicerca ricerche={tutte} ora={perInput(adesso())} />
    {chiuse.length > 0 && <section className="scheda"><h2>Ricerche chiuse <span className="conta">{chiuse.length}</span></h2><ul className="ricerche">{chiuse.map(riga)}</ul></section>}
  </main></>);
}
