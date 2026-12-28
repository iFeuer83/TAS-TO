import { scrivi, leggi } from '@/lib/db';
import { cifre, localizzazione, presentiOra, segreto, type Posizione } from '@/lib/posizioni';
import { bot } from '@/lib/telegram';
import { adesso } from '@/lib/tempo';

export const dynamic = 'force-dynamic';

type Messaggio = {
  chat: { id: number; type: string }; from?: { id: number }; text?: string;
  contact?: { phone_number: string; user_id?: number };
  location?: { latitude: number; longitude: number; horizontal_accuracy?: number; live_period?: number };
};

const ISTRUZIONI = 'Ora condividi la posizione in tempo reale:\n1. tocca la graffetta 📎 qui sotto\n2. scegli "Posizione"\n3. scegli "Condividi posizione in tempo reale"\n4. imposta "Fino alla disattivazione" (oppure 8 ore)\n\nQuando lasci l\'UCL interrompi la condivisione.';

const rispondi = (chat: number, text: string, reply_markup: object = { remove_keyboard: true }) =>
  bot('sendMessage', { chat_id: chat, text, reply_markup }, 'TELEGRAM_LOCATOR_TOKEN');

async function gestisci(m: Messaggio, modificato: boolean) {
  // Solo chat private: nei gruppi il bot non ascolta.
  if (m.chat.type !== 'private') return;
  const chat = m.chat.id;
  const [c] = await leggi<Posizione & { avvisato: number }>('SELECT * FROM localizzazioni WHERE chat_id = ?', [chat]);
  if (m.contact) {
    // Vale solo il numero del proprio account, non un contatto inoltrato.
    if (m.contact.user_id !== m.from?.id) return void await rispondi(chat, 'Usa il pulsante "Condividi il mio numero".');
    await scrivi([{ sql: 'INSERT INTO localizzazioni (chat_id, telefono) VALUES (?,?) ON CONFLICT (chat_id) DO UPDATE SET telefono = excluded.telefono, abbinato = NULL, avvisato = 0', args: [chat, m.contact.phone_number] }]);
    const noto = (await presentiOra()).some(p => cifre(p.cellulare) === cifre(m.contact!.phone_number));
    return void await rispondi(chat, `${noto ? 'Registrazione trovata. ' : 'Il tuo numero non risulta ancora tra i presenti: avvisa l\'operatore all\'UCL. '}${ISTRUZIONI}`);
  }
  if (!c) {
    if (modificato) return;
    return void await rispondi(chat, 'Gestionale TAS-TO, Vigili del Fuoco di Torino.\nPer farti localizzare durante la ricerca premi il pulsante qui sotto. Condividendo numero e posizione acconsenti al loro uso per l\'attività di soccorso; puoi interrompere quando vuoi.',
      { keyboard: [[{ text: '📱 Condividi il mio numero', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
  }
  if (!m.location) return modificato ? undefined : void await rispondi(chat, ISTRUZIONI);
  const presente = (await presentiOra()).some(p => cifre(p.cellulare) === cifre(c.abbinato ?? c.telefono));
  if (!presente) {
    // Chi non e' (piu') presente in una ricerca aperta non viene registrato.
    await scrivi([{ sql: 'UPDATE localizzazioni SET lat = NULL, lon = NULL, precisione = NULL, aggiornata = NULL, in_diretta = 0, avvisato = 1 WHERE chat_id = ?', args: [chat] }]);
    if (!c.avvisato || !modificato) await rispondi(chat, 'Non risulti presente in una ricerca aperta: la posizione non viene registrata. Puoi interrompere la condivisione.');
    return;
  }
  const diretta = !!m.location.live_period;
  await scrivi([{ sql: 'UPDATE localizzazioni SET lat = ?, lon = ?, precisione = ?, aggiornata = ?, in_diretta = ?, avvisato = 0 WHERE chat_id = ?',
    args: [m.location.latitude, m.location.longitude, m.location.horizontal_accuracy ?? null, adesso(), diretta ? 1 : 0, chat] }]);
  if (!modificato) await rispondi(chat, diretta ? '✅ Posizione in tempo reale attiva. Puoi mettere il telefono in tasca.' : 'Ho ricevuto una posizione fissa. Per farti seguire scegli "Condividi posizione in tempo reale".');
}

export async function POST(req: Request) {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== segreto()) return new Response(null, { status: 401 });
  if (await localizzazione()) {
    const a = await req.json() as { message?: Messaggio; edited_message?: Messaggio };
    const m = a.message ?? a.edited_message;
    if (m) await gestisci(m, !a.message);
  }
  return new Response('ok');
}
