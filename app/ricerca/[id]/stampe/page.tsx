import Icona from '@/componenti/Icona';
import Testata from '@/componenti/Testata';
import { squadre } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { nomeSquadra } from '@/lib/squadre';
import { dataOra } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Stampe({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r, turni } = await contesto(params);
  const perTurno = await Promise.all(turni.map(t => squadre(t, turni)));
  const voce = (via: string, disegno: string, nome: string) => <li key={via}><a className="bottone" target="_blank" href={`/ricerca/${r.id}${via}${via.includes('?') ? '&' : '?'}stampa=1`}><Icona di={disegno} lato={26} />{nome}</a></li>;
  return (<><Testata utente={utente} ricerca={r} attiva="stampe" /><main>
    <section className="scheda"><h2>Tutta la ricerca</h2><p className="nota">Ogni stampa si apre in una nuova scheda. Per salvarla, scegli &quot;Salva come PDF&quot; al posto della stampante.</p>
      <ul className="elenco-stampe">{voce('/cronologico', 'registro', 'Cronologico')}</ul></section>
    {turni.map((t, i) => { const s = perTurno[i]; return <section key={t.id} className="scheda"><h2>Turno {i + 1}{t.turno_tas && ` (${t.turno_tas})`} <small>{dataOra(t.inizio)}{t.fine && ` - ${dataOra(t.fine)}`}</small></h2>
      <ul className="elenco-stampe">{voce(`/elenco?turno=${t.id}`, 'gruppo', 'Elenco soccorritori')}{voce(`/riepilogo?turno=${t.id}`, 'scarpone', 'Riepilogo squadre')}{voce(`/turno?turno=${t.id}`, 'casco', 'Riepilogo turno')}
        {s.length > 0 && voce(`/stampe/squadre?turno=${t.id}`, 'soccorritore', `Tutti i moduli squadra (${s.length})`)}</ul>
      {s.length > 1 && <><h3>Un solo modulo</h3><ul className="elenco-stampe">{s.map(x => voce(`/squadre/${x.id}`, x.tipo, nomeSquadra(x)))}</ul></>}</section>; })}
  </main></>);
}
