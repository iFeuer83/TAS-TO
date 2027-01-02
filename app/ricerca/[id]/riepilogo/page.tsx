import Aggiorna from '@/componenti/Aggiorna';
import Icona from '@/componenti/Icona';
import Link from 'next/link';
import Mappa from '@/componenti/Mappa';
import Intestazione from '@/componenti/Intestazione';
import SceltaTurno from '@/componenti/SceltaTurno';
import { Stato, Tappa } from '@/componenti/Squadre';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { daGlobal } from '@/lib/global';
import { squadre } from '@/lib/dati';
import { riferimenti } from '@/lib/riferimenti';
import { luogo } from '@/lib/luogo';
import { contesto } from '@/lib/pagina';
import { localizzazione, posizioni } from '@/lib/posizioni';
import { nomeGps, nomeSquadra, oltreLimite, TAPPE } from '@/lib/squadre';
import { adesso, dataOra, oraBreve } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Riepilogo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const tutte = await squadre(t, turni), ora = adesso();
  const global = await daGlobal(r.id);
  const conMappa = await localizzazione() && (r.stato === 'aperta' || riferimenti(r).length > 0 || !!global);
  const collegati = conMappa ? (await posizioni(r.id)).collegati : [];
  // Un punto per squadra non rientrata: la posizione piu' recente tra i suoi componenti.
  const punti = tutte.filter(s => !s.rientro).flatMap(s => {
    const x = collegati.filter(c => c.lat !== null && s.componenti.some(m => m.presenza_id === c.id)).sort((a, b) => a.minuti! - b.minuti!)[0];
    return x ? [{ id: String(s.id), nome: nomeSquadra(s), squadra: '', lat: x.lat!, lon: x.lon!, vecchia: !x.inDiretta || x.minuti! > 15 }] : [];
  });
  const p = luogo(r);
  return (<><Testata utente={utente} ricerca={r} attiva="riepilogo" turno={scelto} /><Aggiorna /><main className="ampio">
    <div className="testa-riepilogo">
      <div className="intestazione"><Intestazione titolo="Riepilogo squadre" r={r} t={t} /></div>
      {conMappa && <Link href={`/ricerca/${r.id}/mappa`} className="anteprima solo-schermo" aria-label="Apri la pagina Posizioni">
        <Mappa piccola disegni={global?.disegni} punti={punti} segni={[]} riferimenti={riferimenti(r)} percorsi={[]} centro={p ? [p.lat, p.lon] : null} />
        <span>{punti.length ? `${punti.length === 1 ? '1 squadra' : `${punti.length} squadre`} sulla mappa` : 'Nessuna squadra con posizione'} · apri ›</span></Link>}
    </div>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}/riepilogo`} />
    <p className="solo-schermo"><Stampa /></p>
    <div className="scorri"><table className="gestionale riepilogo schede">
      <thead><tr><th rowSpan={2} className="solo-schermo situazione">Situazione</th><th rowSpan={2}>Data</th><th rowSpan={2} className="sigla">Sigla squadra</th><th rowSpan={2}>Mission</th><th colSpan={2}>Stato</th><th rowSpan={2}>Unità</th><th colSpan={2}>GPS</th><th colSpan={2}>Radio</th><th rowSpan={2} className="capo-squadra">Team leader</th><th rowSpan={2}>Ente / Amm.</th><th colSpan={4}>Orari</th><th rowSpan={2} className="note-col">Note</th></tr>
        <tr><th>Aperto</th><th>Chiuso</th><th>Sigle</th><th>Tot.</th><th>ID TL</th><th>Tot.</th>{TAPPE.map(([k, n]) => <th key={k}>{n}</th>)}</tr></thead>
      <tbody>{tutte.map(s => { const c = s.componenti; return (
        <tr key={s.id} className={s.rientro && s.esito === 'non battuta' ? 'non-battuta' : oltreLimite(s, ora) ? 'oltre' : ''}>
          <td className="solo-schermo situazione"><Stato s={s} adesso={ora} />{r.stato === 'aperta' && <Tappa s={s} ricercaId={r.id} />}</td>
          <td className="num di-troppo">{s.uscita ? dataOra(s.uscita).slice(0, 10) : ''}</td><td className="num"><span className="spec"><Icona di={s.tipo} lato={28} /><strong>{nomeSquadra(s)}</strong></span></td><td data-t="Mission">{s.missione}</td>
          <td className="di-troppo">{s.uscita ? 'X' : ''}</td><td className="di-troppo">{s.rientro ? 'X' : ''}</td><td data-t="Unità">{c.length}</td>
          <td data-t="GPS">{c.filter(x => x.gps).map(x => nomeGps(x.gps)).join(', ')}</td><td className="di-troppo">{c.filter(x => x.gps).length}</td><td data-t="Radio TL">{c[0]?.radio}</td><td className="di-troppo">{c.filter(x => x.radio).length}</td>
          <td data-t="Team leader">{c[0]?.nominativo}</td><td data-t="Ente">{c[0]?.ente}</td>{TAPPE.map(([k, n]) => <td key={k} data-t={n} className="num">{oraBreve(s[k], t.inizio)}</td>)}<td data-t="Note">{s.note}</td>
        </tr>); })}
        {!tutte.length && <tr><td colSpan={18} className="vuoto">Nessuna squadra in questo turno.</td></tr>}</tbody></table></div>
  </main></>);
}
