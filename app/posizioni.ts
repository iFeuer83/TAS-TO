'use server';
import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { richiediUtente } from '@/lib/auth';
import { leggi, scrivi } from '@/lib/db';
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
  await richiediUtente();
  const [p] = await leggi<{ cellulare: string | null }>('SELECT cellulare FROM presenze WHERE id = ?', [String(f.get('presenza') ?? '')]);
  if (!p?.cellulare) return { errore: 'Scegli un nominativo con il cellulare compilato.' };
  await scrivi([{ sql: 'UPDATE localizzazioni SET abbinato = ?, avvisato = 0 WHERE chat_id = ?', args: [p.cellulare, Number(f.get('chat_id'))] }]);
  revalidatePath('/', 'layout');
}

export async function prendiSos(f: FormData): Promise<{ errore?: string } | void> {
  const u = await richiediUtente();
  await scrivi([{ sql: 'UPDATE segnalazioni SET presa_da = ?, presa_il = ? WHERE id = ? AND presa_il IS NULL', args: [u.nome, adesso(), Number(f.get('id'))] }]);
  revalidatePath('/', 'layout');
}
