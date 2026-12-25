import { redirect } from 'next/navigation';
import ChiudiRicerca from '@/componenti/ChiudiRicerca';
import Testata from '@/componenti/Testata';
import { chiusura, presenti, squadreUscite } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { nomeSquadra } from '@/lib/squadre';
import { adesso, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Chiudi({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r } = await contesto(params);
  if (r.stato === 'chiusa') redirect(`/ricerca/${r.id}`);
  const [c, qui, uscite] = await Promise.all([chiusura(r.id), presenti(r.id), squadreUscite(r.id)]);
  const fuori = uscite.filter(s => !s.rientro);
  const avviso = [qui.length && `${qui.length} soccorritori risultano ancora presenti.`, fuori.length && `Non sono ancora rientrate: ${fuori.map(nomeSquadra).join(', ')}.`].filter(Boolean).join(' ');
  return <><Testata utente={utente} ricerca={r} attiva="gestione" /><main><ChiudiRicerca r={r} c={c} squadre={uscite.map(s => ({ id: s.id, nome: `${nomeSquadra(s)}${s.missione ? `, mission ${s.missione}` : ''}` }))} anno={Number((r.inizio ?? adesso()).slice(0, 4))} ora={perInput(adesso())} avviso={avviso} /></main></>;
}
