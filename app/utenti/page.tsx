import { creaUtente, modificaUtente } from '../azioni';
import Modulo from '@/componenti/Modulo';
import Testata from '@/componenti/Testata';
import { richiediUtente } from '@/lib/auth';
import { leggi } from '@/lib/db';
export const dynamic = 'force-dynamic';
export default async function Utenti() {
  const io = await richiediUtente(true);
  const tutti = await leggi<{ id: number; nome: string; ruolo: string; attivo: number }>('SELECT id, nome, ruolo, attivo FROM utenti ORDER BY nome');
  return (<><Testata utente={io} /><main>
    <Modulo azione={creaUtente} className="scheda" avviso="Utente creato"><h2>Nuovo utente</h2><div className="campi">
      <label>Nome utente <input name="nome" autoComplete="off" required /></label>
      <label>Password <input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      <label>Ruolo <select name="ruolo"><option value="operatore">Operatore TAS</option><option value="admin">Admin</option></select></label>
    </div><button className="primario">Crea utente</button></Modulo>
    <section className="scheda"><h2>Utenti</h2>{tutti.map(u => (
      <Modulo key={u.id} azione={modificaUtente} className="partenza"><input type="hidden" name="id" value={u.id} />
        <span><strong>{u.nome}</strong><small>{u.ruolo}{!u.attivo && ', disattivato'}</small></span>
        <input name="password" type="password" autoComplete="new-password" placeholder="Nuova password" aria-label={`Nuova password di ${u.nome}`} />
        <button name="cosa" value="password">Cambia password</button>
        {u.id !== io.id && <button name="cosa" value="attivo">{u.attivo ? 'Disattiva' : 'Riattiva'}</button>}
      </Modulo>))}</section>
  </main></>);
}
