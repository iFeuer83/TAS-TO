import { redirect } from 'next/navigation';
import { abbinaPosizione, rimuoviNumeri, pulisciSegnalazioni } from '@/app/posizioni';
import Aggiorna from '@/componenti/Aggiorna';
import Mappa from '@/componenti/Mappa';
import Global from '@/componenti/Global';
import Modulo from '@/componenti/Modulo';
import Testata from '@/componenti/Testata';
import { contesto } from '@/lib/pagina';
import { datiMappa } from '@/lib/mappa';
import { localizzazione } from '@/lib/posizioni';

export const dynamic = 'force-dynamic';

export default async function PaginaMappa({ params }: { params: Promise<{ id: string }> }) {
  const { utente, scrive, ricerca: r } = await contesto(params);
  if (!await localizzazione()) redirect(`/ricerca/${r.id}`);
  const { collegati, sconosciuti, senza, squadra, segnalate, percorsi, global, mappa } = await datiMappa(r);
  return (<><Testata utente={utente} ricerca={r} attiva="mappa" /><Aggiorna /><main className="ampio">
    <h1>Posizioni <small>{mappa.punti.length} sulla mappa</small></h1>
    <Global soloStato ricerca={r.id} aperta={r.stato === 'aperta'} dati={global} />
    <Mappa {...mappa} />
    <p className="nota">Punto rosso: aggiornato. Punto grigio: fermo da oltre 15 minuti . Giallo: reperto. Azzurro: punto di interesse. Rosso grande: SOS. Segnaposto rossi UPN e PUA: persona cercata; il cerchio è l'area di ricerca, 1 km di raggio. Furgone: UCL. RIT: punto di ritrovamento, nel colore del codice INDIA.</p>
    {percorsi.length > 0 && <section className="scheda"><h2>Percorsi ({percorsi.length})</h2><ul className="percorsi">{percorsi.map(t => {
      const url = `/ricerca/${r.id}/tracce?persona=${encodeURIComponent(t.id)}&formato=`;
      return <li key={t.id}><span><strong>{t.nome}</strong>{squadra.get(t.id) && ` · ${squadra.get(t.id)}`}</span><span><a className="bottone" href={`${url}gpx`}>GPX</a> <a className="bottone" href={`${url}kml`}>KML</a></span></li>;
    })}</ul></section>}
    {segnalate.length > 0 && <section id="segnalazioni" className="scheda"><h2>Segnalazioni ({segnalate.length})</h2>
      {segnalate.some(s => s.tipo !== 'SOS' && s.lat !== null) && <p>Tutti i reperti e punti: <a className="bottone" href={`/ricerca/${r.id}/tracce?punto=tutti&formato=gpx`}>GPX</a> <a className="bottone" href={`/ricerca/${r.id}/tracce?punto=tutti&formato=kml`}>KML</a></p>}<ul>{segnalate.map(s => <li key={s.id}>
      <strong>{s.tipo}</strong> ore {s.quando.slice(11)} · {s.nominativo}{s.squadra && ` (${s.squadra})`}{s.testo && ` — ${s.testo}`}
      {s.lat === null ? ' · senza posizione' : <> · <a href={`https://www.google.com/maps/search/?api=1&query=${s.lat.toFixed(6)},${s.lon!.toFixed(6)}`} target="_blank" rel="noreferrer">Google Maps</a> · <a href={`/ricerca/${r.id}/tracce?punto=${s.id}&formato=gpx`}>GPX</a> · <a href={`/ricerca/${r.id}/tracce?punto=${s.id}&formato=kml`}>KML</a></>}
      {s.foto?.split(' ').map((_, n, tutte) => <span key={n}> · <a href={`/ricerca/${r.id}/foto/${s.id}?n=${n}`} target="_blank" rel="noreferrer">Foto{tutte.length > 1 && ` ${n + 1}`}</a></span>)}
      {utente.ruolo === 'admin' && s.tipo !== 'SOS' && ([...(s.foto ? [['foto', 'Elimina foto']] : []), ['punti', 'Elimina']]).map(([cosa, nome]) =>
        <Modulo key={cosa} azione={pulisciSegnalazioni} avviso="" className="tappa" conferma={`${nome}: ${s.tipo} delle ${s.quando.slice(11)}?`}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="cosa" value={cosa} /><button>{nome}</button></Modulo>)}
      {s.tipo === 'SOS' && (s.presa_da ? ` · preso in carico da ${s.presa_da}` : ' · DA PRENDERE IN CARICO')}</li>)}</ul></section>}
    <section className="scheda"><h2>Collegati ({collegati.length})</h2>
      {!collegati.length && <p className="nota">Nessuno ha ancora collegato Telegram.</p>}
      <ul>{collegati.map(c => <li key={c.id}><strong>{c.nominativo}</strong>{squadra.get(c.id) && ` · ${squadra.get(c.id)}`}{' — '}
        {c.lat === null ? 'numero condiviso, posizione non ancora ricevuta' : <>{c.minuti === 0 ? 'adesso' : `${c.minuti} min fa`}{!c.inDiretta && ', non in diretta'} · <a href={`https://www.google.com/maps/search/?api=1&query=${c.lat.toFixed(6)},${c.lon!.toFixed(6)}`} target="_blank" rel="noreferrer">Apri in Google Maps</a></>}</li>)}</ul>
      {senza.length > 0 && <details><summary>Presenti senza Telegram collegato ({senza.length})</summary><p>{senza.map(s => s.nominativo).join(', ')}</p></details>}
    </section>
    {scrive && sconosciuti.length > 0 && <section className="scheda"><h2>Numeri da abbinare ({sconosciuti.length})</h2>
      <p className="nota">Questi telefoni hanno scritto al bot nelle ultime 12 ore, ma il numero non corrisponde a nessun presente. Di solito è chi ha indicato un altro numero nel modulo: scegli il nominativo e tocca Abbina. Se non è un tuo soccorritore, tocca Rimuovi. Alla chiusura della ricerca vengono cancellati.</p>
      {sconosciuti.map(c => <div key={c.chat_id} className="da-abbinare">
      <Modulo azione={abbinaPosizione} avviso="Abbinato" className="partenza"><input type="hidden" name="ricerca_id" value={r.id} /><input type="hidden" name="chat_id" value={c.chat_id} /><strong>{c.telefono}</strong>
        <select name="presenza" aria-label={`Chi usa il numero ${c.telefono}`} required defaultValue=""><option value="">Scegli il nominativo…</option>{senza.filter(s => s.cellulare).map(s => <option key={s.id} value={s.id}>{s.nominativo}</option>)}</select>
        <button>Abbina</button></Modulo>
        <Modulo azione={rimuoviNumeri} avviso="" className="tappa"><input type="hidden" name="ricerca_id" value={r.id} /><input type="hidden" name="chat_id" value={c.chat_id} /><button>Rimuovi</button></Modulo></div>)}
      {sconosciuti.length > 1 && <Modulo azione={rimuoviNumeri} avviso="" className="tappa" conferma="Rimuovere tutti i numeri da abbinare?"><input type="hidden" name="ricerca_id" value={r.id} />{sconosciuti.map(c => <input key={c.chat_id} type="hidden" name="chat_id" value={c.chat_id} />)}<button>Rimuovi tutti</button></Modulo>}</section>}
  </main></>);
}
