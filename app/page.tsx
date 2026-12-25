import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import Icona, { Scena } from '@/componenti/Icona';
import Riapri from '@/componenti/Riapri';
import NuovaSimulazione from '@/componenti/NuovaSimulazione';
import Elimina from '@/componenti/Elimina';
import NuovaRicerca from '@/componenti/NuovaRicerca';
import Testata from '@/componenti/Testata';
import { richiediUtente } from '@/lib/auth';
import { inAttesa, ricerche, simulazione } from '@/lib/dati';
import { riassunto } from '@/lib/esito';
import { faiArrivare } from '@/lib/simulazione';
import { adesso, dataOra, ORE_RIAPERTURA, perInput, riapribile } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Home() {
  const utente = await richiediUtente();
  await faiArrivare();
  const [tutte, attesa, sim] = await Promise.all([ricerche(), inAttesa(), simulazione()]);
  const finte = sim ? await inAttesa(sim.id) : [];
  const aperte = tutte.filter(x => x.stato === 'aperta'), admin = utente.ruolo === 'admin';
  const chiuse = tutte.filter(x => x.stato === 'chiusa' && (admin || riapribile(x.chiusa_il)));
  // All'operatore arriva solo l'essenziale delle ricerche che non puo' aprire.
  const note = tutte.filter(x => !x.prova).map(x => ({ id: x.id, comune: x.comune, stato: x.stato, apribile: admin || x.stato === 'aperta', riapribile: admin || riapribile(x.chiusa_il), dettagli: admin || x.stato === 'aperta' ? `${x.localita ? `${x.localita}, ` : ''}relazione ${x.numero_relazione ? `${x.numero_relazione}/${x.anno_relazione}` : 'mancante'}, iniziata il ${dataOra(x.inizio).slice(0, 10)}` : '' }));
  const riga = (x: (typeof tutte)[number]) => (
    <li key={x.id}>
      <span>{!!x.prova && <em className="etichetta">Simulazione</em>} <strong>{x.comune}{x.localita && `, ${x.localita}`}</strong><small>dal {dataOra(x.inizio)}{x.chiusa_il && ` al ${dataOra(x.chiusa_il)}`}</small></span>
      <span><i className={`led ${x.numero_relazione ? 'verde' : 'manca'}`} /> {x.numero_relazione ? `Relazione ${x.numero_relazione}/${x.anno_relazione}` : 'N. relazione mancante'}</span>
      <span>{x.stato === 'aperta' ? `${x.presenti} presenti su ${x.totale}` : `${x.totale} soccorritori`}, {x.squadre} squadre{x.stato === 'chiusa' && riassunto(x) && <small>{riassunto(x)}</small>}</span>
      <span className="comandi">{x.stato === 'aperta' ? <Link className="bottone primario" href={`/ricerca/${x.id}`}>Lavora su questa</Link> : <>
        {admin && <Link className="bottone" href={`/ricerca/${x.id}/elenco`}>Consulta</Link>}
        {admin && <Link className="bottone" href={`/ricerca/${x.id}/stampe`}>Stampe</Link>}
        <Riapri id={x.id} nome={x.comune} /></>}
        {admin && <Elimina id={x.id} nome={x.comune} relazione={x.numero_relazione ? `Relazione ${x.numero_relazione}/${x.anno_relazione}` : 'Senza numero di relazione'} persone={x.totale} squadre={x.squadre} />}</span>
    </li>);
  return (<><Testata utente={utente} /><Aggiorna /><Scena /><main>
    {attesa.length > 0 && <p className="avviso"><strong>{attesa.length} registrazioni in attesa.</strong> Per assegnarle serve una ricerca attiva: creane una nuova o apri quella in corso.{admin && !aperte.some(x => !x.prova) && <> Se sono vecchie, puoi <Link href="/utenti#pulizia">cancellarle</Link>.</>}</p>}
    {finte.length > 0 && <p className="avviso prova-attesa"><strong>SIMULAZIONE: {finte.length} registrazioni in attesa.</strong> {sim!.ricerca_id ? 'Assegnale dalla ricerca di prova.' : 'Apri la ricerca come faresti in un intervento vero, scegliendo comune e località.'}</p>}
    {aperte.length ? <section className="scheda"><h2>{aperte.length === 1 ? 'Ricerca attiva' : 'Ricerche attive'}</h2><ul className="ricerche">{aperte.map(riga)}</ul></section>
      : <section className="scheda neutra"><Icona di="ucl" lato={84} /><div><h1>Nessuna ricerca attiva</h1><p>Creane una nuova{chiuse.length > 0 && (admin ? ', oppure scegli una ricerca chiusa da consultare' : ', oppure riapri quella appena chiusa')}.</p></div></section>}
    <NuovaRicerca ricerche={note} ora={perInput(adesso())} simulazione={!!sim && !sim.ricerca_id} />
    {admin && <NuovaSimulazione s={sim} />}
    {chiuse.length > 0 && <section className="scheda"><h2>{admin ? 'Ricerche chiuse' : 'Chiuse di recente'} <span className="conta">{chiuse.length}</span></h2>{!admin && <p className="nota">Puoi riaprire una ricerca entro {ORE_RIAPERTURA} ore dalla chiusura. Dopo, serve un admin.</p>}<ul className="ricerche">{chiuse.map(riga)}</ul></section>}
  </main></>);
}
