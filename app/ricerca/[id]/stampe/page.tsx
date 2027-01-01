import Link from 'next/link';
import Intestazione from '@/componenti/Intestazione';
import SceltaTurno from '@/componenti/SceltaTurno';
import Testata from '@/componenti/Testata';
import { squadre } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { nomeSquadra } from '@/lib/squadre';

export const dynamic = 'force-dynamic';

export default async function Stampe({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const elenco = await squadre(t, turni);
  const base = `/ricerca/${r.id}`, q = `?turno=${t.id}&stampa=1`;
  const voce = (titolo: string, cosa: string, via: string, csv?: string) => <li><span><strong>{titolo}</strong><small>{cosa}</small></span>
    <span><Link className="bottone" href={`${base}${via}${q}`}>Apri e stampa</Link>{csv && <> <a className="bottone" href={`${base}${csv}`}>Excel</a></>}</span></li>;
  return (<><Testata utente={utente} ricerca={r} attiva="stampe" turno={scelto} /><main className="ampio">
    <div className="intestazione"><Intestazione titolo="Stampe" r={r} t={t} /></div>
    <SceltaTurno turni={turni} turno={t} base={`${base}/stampe`} />
    <section className="scheda"><ul className="stampe">
      {voce('Elenco soccorritori', 'Registro del turno, in ordine di arrivo', '/elenco', `/csv?turno=${t.id}`)}
      {voce('Composizione squadre', `Tutti i moduli del turno, uno per foglio (${elenco.length})`, '/stampe/squadre')}
      {voce('Riepilogo squadre', 'Missioni, GPS, radio e orari', '/riepilogo')}
      {voce('Riepilogo turno', 'Soccorritori per ente e specializzazione', '/turno')}
      {voce('Cronologico', 'Tutti gli eventi della ricerca', '/cronologico', '/cronologico/csv')}
      {voce('Mappa operativa', 'Zone, punti e percorsi che tieni accesi', '/stampe/mappa')}
    </ul></section>
    {elenco.length > 0 && <section className="scheda"><h2>Modulo di una sola squadra</h2><p className="scelta-squadre">{elenco.map(s =>
      <Link key={s.id} className="bottone" href={`${base}/squadre/${s.id}${q}`}>{nomeSquadra(s)}</Link>)}</p></section>}
  </main></>);
}
