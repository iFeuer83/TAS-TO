import 'server-only';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { leggi } from './db';

export type Utente = { id: number; nome: string; ruolo: 'operatore' | 'admin' | 'visualizzatore' };
/** Chi e' in sola lettura non e' mai operatore ne' admin, qualunque cosa dica la colonna ruolo. */
export const RUOLO = "CASE WHEN sola_lettura = 1 THEN 'visualizzatore' ELSE ruolo END";
const COOKIE = 'tasto', ORE = 16;

export function creaHash(password: string) {
  const sale = randomBytes(16).toString('hex');
  return `${sale}:${scryptSync(password, sale, 64).toString('hex')}`;
}
export function verificaHash(password: string, hash: string) {
  const [sale, atteso] = hash.split(':');
  return uguali(scryptSync(password, sale, 64), Buffer.from(atteso, 'hex'));
}
export function uguali(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}
function firma(testo: string) {
  const chiave = process.env.SESSION_SECRET ?? '';
  if (chiave.length < 16) throw new Error('SESSION_SECRET manca o ha meno di 16 caratteri');
  return createHmac('sha256', chiave).update(testo).digest();
}
/** L'impronta della password nel cookie chiude le sessioni quando la password cambia. */
const impronta = (hash: string) => hash.slice(-12);

export async function apriSessione(id: number, hash: string) {
  const testo = `${id}.${Date.now() + ORE * 3600000}.${impronta(hash)}`;
  (await cookies()).set(COOKIE, `${testo}.${firma(testo).toString('hex')}`, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: ORE * 3600
  });
}
export async function chiudiSessione() { (await cookies()).delete(COOKIE); }

export async function utenteCorrente(): Promise<Utente | null> {
  const parti = (await cookies()).get(COOKIE)?.value.split('.') ?? [];
  if (parti.length !== 4) return null;
  const [id, scade, imp, sigillo] = parti;
  if (!uguali(firma(`${id}.${scade}.${imp}`), Buffer.from(sigillo, 'hex')) || Number(scade) < Date.now()) return null;
  const [u] = await leggi<Utente & { hash: string }>(`SELECT id, nome, ${RUOLO} ruolo, hash FROM utenti WHERE id = ? AND attivo = 1`, [Number(id)]);
  return u && impronta(u.hash) === imp ? { id: u.id, nome: u.nome, ruolo: u.ruolo } : null;
}
/** Solo per il quadro della situazione: entra chiunque abbia un accesso, anche in sola lettura. */
export async function richiediLettore(): Promise<Utente> {
  const u = await utenteCorrente();
  if (!u) redirect('/login');
  return u;
}
/** Porta di ogni pagina, file e azione del gestionale: chi e' in sola lettura viene sempre rimandato al quadro. */
export async function richiediUtente(admin = false): Promise<Utente> {
  const u = await utenteCorrente();
  if (!u) redirect('/login');
  if (u.ruolo === 'visualizzatore') redirect('/quadro');
  if (admin && u.ruolo !== 'admin') redirect('/');
  return u;
}
