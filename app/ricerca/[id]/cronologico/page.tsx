import Aggiorna from '@/componenti/Aggiorna';
import Cronologico from '@/componenti/Cronologico';
import Testata from '@/componenti/Testata';
import { cronologico, squadreAttive } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { nomeSquadra } from '@/lib/squadre';
import { REPARTO } from '@/lib/esito';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function PaginaCronologico({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r } = await contesto(params);
  const [eventi, attive] = await Promise.all([cronologico(r.id), squadreAttive(r.id)]);
  const nomi = [...new Set([...attive.map(nomeSquadra), ...eventi.map(e => e.chi).reverse()])].slice(0, 60);
  return (<><Testata utente={utente} ricerca={r} attiva="cronologico" /><Aggiorna /><main className="ampio">
    <div className="intestazione capo-cronologico"><div><p className="ministero">Dipartimento dei Vigili del Fuoco del Soccorso Pubblico e della Difesa Civile<br />Direzione Centrale per l&apos;Emergenza, il Soccorso Tecnico e l&apos;Antincendio Boschivo<br /><strong>{REPARTO}</strong></p><h1>Cronologico</h1>
      <p className="localita"><span>Località</span> <strong>{r.localita ? `${r.localita}, ` : ''}{r.comune}</strong></p></div><img src="/logo.png" alt="" width={80} height={80} /></div>
    <Cronologico eventi={eventi} nomi={nomi} ricercaId={r.id} ora={perInput(adesso())} bloccato={r.stato === 'chiusa'} />
  </main></>);
}
