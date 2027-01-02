import Link from 'next/link';
import { creaUtente, eliminaUtente, modificaUtente, togliOperatore } from '../azioni';
import NuoviOperatori from '@/componenti/NuoviOperatori';
import Modulo from '@/componenti/Modulo';
import Testata from '@/componenti/Testata';
import { richiediUtente, RUOLO } from '@/lib/auth';
import Aggiorna from '@/componenti/Aggiorna';
import { Collega } from '@/componenti/Telegram';
import { gruppoScelto } from '@/lib/telegram';
import Localizzazione, { type Archivio } from '@/componenti/Localizzazione';
import { localizzazione } from '@/lib/posizioni';
import Pulizia from '@/componenti/Pulizia';
import { daPulire, operatoriTas, orfane } from '@/lib/dati';
import { adesso, ORE_RECENTI } from '@/lib/tempo';
import { leggi } from '@/lib/db';
export const dynamic = 'force-dynamic';
export default async function Utenti() {
  const io = await richiediUtente(true);
  const tutti = await leggi<{ id: number; nome: string; ruolo: string; attivo: number }>(`SELECT id, nome, ${RUOLO} ruolo, attivo FROM utenti ORDER BY nome`);
  const limite = adesso(-ORE_RECENTI * 60);
  const [operatori, righe, residui, attive] = await Promise.all([operatoriTas(), daPulire(limite), orfane(limite), leggi<{ comune: string }>("SELECT comune FROM ricerche WHERE stato = 'aperta' AND prova = 0")]);
  return (<><Testata utente={io} /><Aggiorna /><main>
    <section className="scheda"><h2>Operatori TAS 2 <span className="conta">{operatori.length}</span></h2>
      <p className="nota">Sono i nomi proposti nei dati del turno. Togliere un nome da qui non lo cancella dai turni già compilati.</p>
      <NuoviOperatori operatori={operatori} />
      <ul className="elenco-operatori">{operatori.map(o => <li key={o.id}>{o.nome}<Modulo azione={togliOperatore} avviso="" className="tappa" conferma={`Togliere ${o.nome} dagli operatori TAS 2?`}><input type="hidden" name="id" value={o.id} /><button aria-label={`Elimina ${o.nome}`}>Elimina</button></Modulo></li>)}</ul></section>
    <Collega attuale={(await gruppoScelto())?.nome ?? null} />
    <Localizzazione bot={await localizzazione()} archivio={await leggi<Archivio>(`SELECT * FROM (SELECT r.id, r.comune, r.stato,
      (SELECT COUNT(*) FROM segnalazioni s WHERE s.ricerca_id = r.id AND s.tipo <> 'SOS') punti,
      (SELECT COUNT(*) FROM segnalazioni s WHERE s.ricerca_id = r.id AND s.tipo <> 'SOS' AND s.foto IS NOT NULL) foto,
      (SELECT COUNT(DISTINCT presenza_id) FROM tracce t WHERE t.ricerca_id = r.id) percorsi FROM ricerche r) WHERE punti + percorsi > 0 ORDER BY id DESC`)} />
    <Modulo azione={creaUtente} className="scheda" avviso="Utente creato"><h2>Nuovo utente</h2><div className="campi">
      <label>Nome utente <input name="nome" autoComplete="off" required /></label>
      <label>Password <input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      <label>Ruolo <select name="ruolo"><option value="operatore">Operatore TAS</option><option value="visualizzatore">Visualizzatore (solo quadro)</option><option value="admin">Admin</option></select></label>
    </div><p className="nota">Il visualizzatore vede solo il <Link href="/quadro">quadro della situazione</Link>: numeri, squadre e mappa, senza nomi né telefoni. Non può modificare nulla.</p><button className="primario">Crea utente</button></Modulo>
    <section className="scheda"><h2>Utenti</h2>{tutti.map(u => (
      <div key={u.id} className="utente-riga"><Modulo azione={modificaUtente} className="partenza"><input type="hidden" name="id" value={u.id} />
        <span><strong>{u.nome}</strong><small>{u.ruolo}{!u.attivo && ', disattivato'}{u.nome === 'admin' && ', non eliminabile'}</small></span>
        <input name="password" type="password" autoComplete="new-password" placeholder="Nuova password" aria-label={`Nuova password di ${u.nome}`} />
        <button name="cosa" value="password">Cambia password</button>
        {u.id !== io.id && u.nome !== 'admin' && <button name="cosa" value="attivo">{u.attivo ? 'Disattiva' : 'Riattiva'}</button>}</Modulo>
        {u.id !== io.id && u.nome !== 'admin' && <Modulo azione={eliminaUtente} avviso="" className="tappa" conferma={`Eliminare l'utente ${u.nome}? Non potrà più entrare.`}><input type="hidden" name="id" value={u.id} /><button aria-label={`Elimina utente ${u.nome}`}>Elimina</button></Modulo>}</div>))}</section>
    <Pulizia righe={righe} residui={residui} attive={attive.map(x => x.comune)} visto={adesso()} />
  </main></>);
}
