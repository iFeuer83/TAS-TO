import 'server-only';
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { leggi } from './db';

export type Utente = { id: number; nome: string; ruolo: 'operatore' | 'admin' | 'visualizzatore'; /** Numero di questo browser. */ pc: string | null; telefono: boolean; /** Turni per cui ha scelto la sola consultazione. */ consulta: number[]; /** Come compare nel registro. */ firma: string };
/** Chi e' in sola lettura non e' mai operatore ne' admin, qualunque cosa dica la colonna ruolo. */
export const RUOLO = "CASE WHEN sola_lettura = 1 THEN 'visualizzatore' ELSE ruolo END";
const COOKIE = 'tasto', PC = 'tasto_pc', CONSULTA = 'tasto_consulta', ORE = 16;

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
export async function chiudiSessione() { const c = await cookies(); c.delete(COOKIE); c.delete(CONSULTA); }

/** Ogni browser ha un suo numero, che resta anche uscendo: piu' PC entrano con lo stesso utente. */
export async function riconosciPc() {
  const c = await cookies(), gia = c.get(PC)?.value;
  if (gia && /^[0-9a-f]{32}$/.test(gia)) return gia;
  const nuovo = randomBytes(16).toString('hex');
  c.set(PC, nuovo, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 365 * 86400 });
  return nuovo;
}
/** Questo PC ha scelto la sola consultazione per il turno indicato, oppure ci ripensa. */
export async function segnaConsulta(turno: number, si: boolean) {
  const c = await cookies(), altri = turniConsultati(c.get(CONSULTA)?.value).filter(x => x !== turno);
  c.set(CONSULTA, [...altri, ...(si ? [turno] : [])].slice(-10).join('.'), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: ORE * 3600 });
}
const turniConsultati = (v?: string) => (v ?? '').split('.').map(Number).filter(Boolean);

export async function utenteCorrente(): Promise<Utente | null> {
  const parti = (await cookies()).get(COOKIE)?.value.split('.') ?? [];
  if (parti.length !== 4) return null;
  const [id, scade, imp, sigillo] = parti;
  if (!uguali(firma(`${id}.${scade}.${imp}`), Buffer.from(sigillo, 'hex')) || Number(scade) < Date.now()) return null;
  const [u] = await leggi<Pick<Utente, 'id' | 'nome' | 'ruolo'> & { hash: string }>(`SELECT id, nome, ${RUOLO} ruolo, hash FROM utenti WHERE id = ? AND attivo = 1`, [Number(id)]);
  if (!u || impronta(u.hash) !== imp) return null;
  const c = await cookies();
  return { id: u.id, nome: u.nome, ruolo: u.ruolo, firma: u.nome, pc: c.get(PC)?.value || null, consulta: turniConsultati(c.get(CONSULTA)?.value), telefono: /Mobi/i.test((await headers()).get('user-agent') ?? '') };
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
