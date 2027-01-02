'use server';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { richiediUtente } from '@/lib/auth';
import { leggi, scrivi } from '@/lib/db';
import { fermo } from '@/lib/posti';
import { segreto } from '@/lib/posizioni';
import { bot } from '@/lib/telegram';
import { adesso } from '@/lib/tempo';

const BOT = 'TELEGRAM_LOCATOR_TOKEN';

export async function accendiPosizioni(): Promise<{ errore?: string } | void> {
  await richiediUtente(true);
  const io = await bot<{ username: string }>('getMe', {}, BOT);
  if (!io.ok) return { errore: io.errore };
  const h = await headers();
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? h.get('x-forwarded-host') ?? h.get('host');
  const x = await bot('setWebhook', { url: `https://${host}/api/telegram-posizioni`, secret_token: segreto(), allowed_updates: ['message', 'edited_message'], drop_pending_updates: true }, BOT);
  if (!x.ok) return { errore: x.errore };
  await scrivi([{ sql: "INSERT INTO impostazioni (chiave, valore) VALUES ('posizioni', ?) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore", args: [io.result.username] }]);
  revalidatePath('/', 'layout');
}

/** Spegnendo si cancellano anche numeri e posizioni raccolti. */
export async function spegniPosizioni(): Promise<{ errore?: string } | void> {
  await richiediUtente(true);
  await scrivi([{ sql: "DELETE FROM impostazioni WHERE chiave = 'posizioni'", args: [] }, { sql: 'DELETE FROM localizzazioni', args: [] }]);
  await bot('deleteWebhook', { drop_pending_updates: true }, BOT);
  revalidatePath('/', 'layout');
}

export async function abbinaPosizione(f: FormData): Promise<{ errore?: string } | void> {
  const no = await fermo(await richiediUtente(), Number(f.get('ricerca_id')));
  if (no) return { errore: no };
  const [p] = await leggi<{ cellulare: string | null }>('SELECT cellulare FROM presenze WHERE id = ?', [String(f.get('presenza') ?? '')]);
  if (!p?.cellulare) return { errore: 'Scegli un nominativo con il cellulare compilato.' };
  await scrivi([{ sql: 'UPDATE localizzazioni SET abbinato = ?, avvisato = 0 WHERE chat_id = ?', args: [p.cellulare, Number(f.get('chat_id'))] }]);
  revalidatePath('/', 'layout');
}

export async function prendiSos(f: FormData): Promise<{ errore?: string } | void> {
  const u = await richiediUtente();
  // Un SOS si prende in carico da qualunque PC o telefono, anche in sola consultazione: qui fermo serve solo per la firma.
  const [s] = await leggi<{ ricerca_id: number }>('SELECT ricerca_id FROM segnalazioni WHERE id = ?', [Number(f.get('id'))]);
  if (s) await fermo(u, s.ricerca_id);
  await scrivi([{ sql: 'UPDATE segnalazioni SET presa_da = ?, presa_il = ? WHERE id = ? AND presa_il IS NULL', args: [u.firma, adesso(), Number(f.get('id'))] }]);
  revalidatePath('/', 'layout');
}

const SOLO_PUNTI = "tipo IN ('Reperto','Punto di interesse')";

/** Pulizia riservata all'admin: una segnalazione (o le sue foto), oppure tutto cio' che riguarda una ricerca. Gli SOS restano. */
export async function pulisciSegnalazioni(f: FormData): Promise<{ errore?: string } | void> {
  const u = await richiediUtente(true);
  const cosa = String(f.get('cosa')), id = Number(f.get('id')) || 0, rid = Number(f.get('ricerca_id')) || 0;
  const quali = id ? `id = ${id} AND ${SOLO_PUNTI}` : `ricerca_id = ${rid} AND ${SOLO_PUNTI}`;
  if (cosa === 'foto') await scrivi([
    { sql: `UPDATE cronologico SET evento = REPLACE(evento, ' (con foto)', '') WHERE origine IN (SELECT 'segnalazione:' || id FROM segnalazioni WHERE ${quali})`, args: [] },
    { sql: `UPDATE segnalazioni SET foto = NULL WHERE ${quali}`, args: [] }]);
  else if (cosa === 'punti') await scrivi([
    { sql: `UPDATE cronologico SET annullata = 1 WHERE origine IN (SELECT 'segnalazione:' || id FROM segnalazioni WHERE ${quali})`, args: [] },
    { sql: `DELETE FROM segnalazioni WHERE ${quali}`, args: [] }]);
  else if (cosa === 'percorsi' && rid) await scrivi([{ sql: 'DELETE FROM tracce WHERE ricerca_id = ?', args: [rid] }]);
  else return { errore: 'Operazione non riconosciuta.' };
  console.log('pulizia segnalazioni', u.nome, cosa, id || rid);
  revalidatePath('/', 'layout');
}

/** Toglie un numero da abbinare (o quelli elencati). Chi serve si ricollega condividendo di nuovo il numero al bot. */
export async function rimuoviNumeri(f: FormData): Promise<{ errore?: string } | void> {
  const no = await fermo(await richiediUtente(), Number(f.get('ricerca_id')));
  if (no) return { errore: no };
  const ids = f.getAll('chat_id').map(Number).filter(Boolean);
  if (ids.length) await scrivi(ids.map(id => ({ sql: 'DELETE FROM localizzazioni WHERE chat_id = ?', args: [id] })));
  revalidatePath('/', 'layout');
}
