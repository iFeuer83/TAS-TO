import Testata from '@/componenti/Testata';
import { Messaggio } from '@/componenti/Telegram';
import { operatoriTas } from '@/lib/dati';
import { daGlobal } from '@/lib/global';
import { luogo } from '@/lib/luogo';
import { contesto } from '@/lib/pagina';
import { bozza, daInviare, gruppoScelto, invii, ORE_AGGIORNAMENTO } from '@/lib/telegram';
import { riferimenti } from '@/lib/riferimenti';
import { adesso, dataOra } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Telegram({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  // La chiusura va comunicata: per le prime ore questa scheda resta aperta anche agli operatori.
  const { utente, scrive, ricerca: r, turni, scelto } = await contesto(params, searchParams, true);
  const [b, operatori, g, storia, motivo, global] = await Promise.all([bozza(r, turni[turni.length - 1]), operatoriTas(), gruppoScelto(), invii(r.id), daInviare(r), daGlobal(r.id)]);
  const qui = luogo(r);
  const foto = { disegni: global?.disegni ?? [], riferimenti: riferimenti(r), centro: qui ? [qui.lat, qui.lon] as [number, number] : null, quando: dataOra(adesso()) };
  return (<><Testata utente={utente} ricerca={r} attiva="telegram" turno={scelto} /><main>
    {r.prova ? <p className="avviso">{utente.ruolo === 'admin' ? 'È una simulazione: il messaggio parte davvero, con la scritta PROVA in testa.' : 'È una simulazione: può inviare al gruppo solo un admin.'}</p> : <p className="nota">{motivo ?? `L'app ricorda di aggiornare il gruppo ogni ${ORE_AGGIORNAMENTO} ore e quando ci sono novità importanti.`}</p>}
    {(scrive || r.stato === 'chiusa') && <Messaggio foto={foto} key={storia[0]?.id ?? 0} ricercaId={r.id} iniziale={b.testo} aggiunte={b.aggiunte} operatori={operatori.map(o => o.nome)} io={turni[turni.length - 1].op_gestionale ?? ''} gruppo={g?.nome ?? null} prova={!!r.prova} admin={utente.ruolo === 'admin'} />}
    <section className="scheda"><h2>Messaggi inviati <span className="conta">{storia.length}</span></h2>
      {storia.map(x => <details key={x.id}><summary>{dataOra(x.quando)}, {x.operatore}{x.consegna === 'a mano' && ' (inviato a mano)'}{x.mappa === 'inviata' && ' (con mappa)'}{x.mappa === 'non arrivata' && <strong className="oltre"> (testo inviato, mappa NON arrivata)</strong>}</summary><p className="testo-evento">{x.testo}</p></details>)}
      {!storia.length && <p className="vuoto">Ancora nessuno.</p>}</section>
  </main></>);
}
