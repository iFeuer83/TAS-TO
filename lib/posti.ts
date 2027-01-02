import 'server-only';
import type { Utente } from './auth';
import { ricerca, turni, type Ricerca, type Turno } from './dati';
import { leggi } from './db';
import { POSTAZIONI, type Postazioni } from './postazioni';

export type Posto = keyof Postazioni;
export type Occupato = { posto: Posto; pc: string; dal: string };
export const CHIUSA = 'La ricerca è chiusa: per modificarla deve riaprirla un admin.';
const SOLO_LETTURA = 'Non salvato: questo PC è in sola consultazione. Per scrivere prendi una postazione, dal pulsante in alto.';
const nomePosto = (k: Posto) => POSTAZIONI.find(([x]) => x === k)![1];
export const occupati = (turno: number) => leggi<Occupato>('SELECT posto, pc, dal FROM postazioni WHERE turno_id = ?', [turno]);
/** Come si firma nel registro: TAS 2 della postazione, utente (che e' condiviso) e postazione. */
export const firmato = (u: Utente, nome: string | null, k: Posto) => nome ? `${nome} (${u.nome}, ${nomePosto(k)})` : `${u.nome} (${nomePosto(k)})`;

/** Cosa puo' fare questo PC. Il limite vale solo per le ricerche vere aperte; i telefoni consultano e non occupano posti. */
export async function accesso(u: Utente, r: Ricerca, t: Turno) {
  const limite = r.stato === 'aperta' && !r.prova;
  const presi = limite ? await occupati(t.id) : [];
  const mio = presi.find(x => x.pc === u.pc)?.posto ?? null;
  // Finche' la scelta e' da fare la pagina resta com'e' sotto la finestra, cosi' non si perde quanto scritto.
  const chiedi = limite && !mio && !u.telefono && !u.consulta.includes(t.id) && presi.length < POSTAZIONI.length;
  return { limite, mio, chiedi, scrive: r.stato === 'aperta' && (!limite || !!mio || chiedi),
    posti: POSTAZIONI.map(([posto, titolo]) => { const o = presi.find(x => x.posto === posto); return { posto, titolo, nome: t[posto], dal: o?.dal ?? null, mio: posto === mio }; }) };
}

/** Controllo del server prima di ogni scrittura in una ricerca: dice perche' non si puo', oppure mette a posto la firma. */
export async function fermo(u: Utente, rid: number): Promise<string | null> {
  const r = await ricerca(rid);
  if (r?.stato !== 'aperta') return CHIUSA;
  if (r.prova) return null;
  const t = (await turni(rid)).at(-1)!, mio = u.pc && (await occupati(t.id)).find(x => x.pc === u.pc);
  if (!mio) return SOLO_LETTURA;
  u.firma = firmato(u, t[mio.posto], mio.posto);
  return null;
}
