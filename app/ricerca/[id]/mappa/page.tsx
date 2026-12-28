import { redirect } from 'next/navigation';
import { abbinaPosizione } from '@/app/posizioni';
import Aggiorna from '@/componenti/Aggiorna';
import Mappa from '@/componenti/Mappa';
import Modulo from '@/componenti/Modulo';
import Testata from '@/componenti/Testata';
import { squadreAttive } from '@/lib/dati';
import { luogo } from '@/lib/luogo';
import { contesto } from '@/lib/pagina';
import { localizzazione, posizioni } from '@/lib/posizioni';
import { nomeSquadra } from '@/lib/squadre';

export const dynamic = 'force-dynamic';

export default async function PaginaMappa({ params }: { params: Promise<{ id: string }> }) {
  const { utente, ricerca: r } = await contesto(params);
  if (!await localizzazione()) redirect(`/ricerca/${r.id}`);
  const [{ collegati, sconosciuti, senza }, attive] = await Promise.all([posizioni(r.id), squadreAttive(r.id)]);
  const squadra = new Map(attive.flatMap(s => s.componenti.map(c => [c.presenza_id, nomeSquadra(s)] as const)));
  const punti = collegati.filter(c => c.lat !== null).map(c => ({ id: c.id, nome: c.nominativo, squadra: squadra.get(c.id) ?? '', lat: c.lat!, lon: c.lon!, vecchia: !c.inDiretta || c.minuti! > 15 }));
  const p = luogo(r);
  return (<><Testata utente={utente} ricerca={r} attiva="mappa" /><Aggiorna /><main className="ampio">
    <h1>Posizioni <small>{punti.length} sulla mappa</small></h1>
    <Mappa punti={punti} centro={p ? [p.lat, p.lon] : null} />
    <p className="nota">Punto rosso: aggiornato. Punto grigio: fermo da oltre 15 minuti o condivisione interrotta.</p>
    <section className="scheda"><h2>Collegati ({collegati.length})</h2>
      {!collegati.length && <p className="nota">Nessuno ha ancora collegato Telegram.</p>}
      <ul>{collegati.map(c => <li key={c.id}><strong>{c.nominativo}</strong>{squadra.get(c.id) && ` · ${squadra.get(c.id)}`}{' — '}
        {c.lat === null ? 'numero condiviso, posizione non ancora ricevuta' : <>{c.minuti === 0 ? 'adesso' : `${c.minuti} min fa`}{!c.inDiretta && ', non in diretta'} · <a href={`https://www.google.com/maps/search/?api=1&query=${c.lat.toFixed(6)},${c.lon!.toFixed(6)}`} target="_blank" rel="noreferrer">Apri in Google Maps</a></>}</li>)}</ul>
      {senza.length > 0 && <details><summary>Presenti senza Telegram collegato ({senza.length})</summary><p>{senza.map(s => s.nominativo).join(', ')}</p></details>}
    </section>
    {sconosciuti.length > 0 && <section className="scheda"><h2>Numeri da abbinare ({sconosciuti.length})</h2>{sconosciuti.map(c =>
      <Modulo key={c.chat_id} azione={abbinaPosizione} avviso="Abbinato" className="partenza"><input type="hidden" name="chat_id" value={c.chat_id} /><strong>{c.telefono}</strong>
        <select name="presenza" aria-label={`Chi usa il numero ${c.telefono}`} required defaultValue=""><option value="">Scegli il nominativo…</option>{senza.filter(s => s.cellulare).map(s => <option key={s.id} value={s.id}>{s.nominativo}</option>)}</select>
        <button>Abbina</button></Modulo>)}</section>}
  </main></>);
}
