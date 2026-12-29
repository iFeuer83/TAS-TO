import 'server-only';
import { createHmac } from 'node:crypto';
import { leggi, scrivi } from './db';
import { adesso, oreTra } from './tempo';

/** Il nome del bot quando la localizzazione e' accesa; null quando e' spenta. */
export const localizzazione = async () => (await leggi<{ valore: string }>("SELECT valore FROM impostazioni WHERE chiave = 'posizioni'"))[0]?.valore ?? null;

/** Telegram la ripete a ogni messaggio: senza, la chiamata viene rifiutata. */
export const segreto = () => createHmac('sha256', process.env.SESSION_SECRET ?? '').update('posizioni').digest('hex');

/** Ultime dieci cifre: "+39 333 1234567" e "3331234567" sono lo stesso numero. */
const ORE_RECENTI = 12;

export const cifre = (x: string | null | undefined) => (x ?? '').replace(/\D/g, '').slice(-10);

export type Presente = { id: string; nominativo: string; cellulare: string | null; specializzazione: string | null; ricerca_id: number };
export const presentiOra = () => leggi<Presente>(
  "SELECT p.id, p.nominativo, p.cellulare, p.specializzazione, p.ricerca_id FROM presenze p JOIN ricerche r ON r.id = p.ricerca_id WHERE r.stato = 'aperta' AND p.partenza IS NULL AND p.scartata = 0");

export type Posizione = { chat_id: number; telefono: string; abbinato: string | null; lat: number | null; lon: number | null; precisione: number | null; aggiornata: string | null; in_diretta: number; vista: string | null };

/** Le chat collegate e chi, tra i presenti di una ricerca, corrisponde a ciascuna. */
export async function posizioni(ricercaId: number) {
  const [chat, tutti] = await Promise.all([leggi<Posizione>('SELECT * FROM localizzazioni'), presentiOra()]);
  const qui = tutti.filter(p => p.ricerca_id === ricercaId);
  const collegati = qui.flatMap(p => {
    const c = chat.find(x => cifre(x.abbinato ?? x.telefono) === cifre(p.cellulare) && cifre(p.cellulare).length > 5);
    return c ? [{ ...p, lat: c.lat, lon: c.lon, precisione: c.precisione, inDiretta: !!c.in_diretta, minuti: c.aggiornata ? Math.max(0, Math.round(oreTra(c.aggiornata, adesso()) * 60)) : null }] : [];
  });
  const noti = new Set(tutti.map(p => cifre(p.cellulare)));
  return { collegati, // Da abbinare solo chi ha scritto al bot di recente: gli altri non stanno partecipando.
    sconosciuti: chat.filter(c => !noti.has(cifre(c.abbinato ?? c.telefono))
      && [c.vista, c.aggiornata].some(t => t && oreTra(t, adesso()) <= ORE_RECENTI)), senza: qui.filter(p => !collegati.some(c => c.id === p.id)) };
}

/** Alla chiusura o eliminazione di una ricerca si cancellano i numeri di chi non e' presente in un'altra ricerca aperta. */
export async function scollegaNonPresenti() {
  const [chat, tutti] = await Promise.all([leggi<Posizione>('SELECT * FROM localizzazioni'), presentiOra()]);
  const noti = new Set(tutti.map(p => cifre(p.cellulare)));
  const via = chat.filter(c => !noti.has(cifre(c.abbinato ?? c.telefono)));
  if (via.length) await scrivi(via.map(c => ({ sql: 'DELETE FROM localizzazioni WHERE chat_id = ?', args: [c.chat_id] })));
}
