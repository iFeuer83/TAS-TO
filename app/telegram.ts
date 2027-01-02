'use server';
import { revalidatePath } from 'next/cache';
import { richiediUtente } from '@/lib/auth';
import { ricerca } from '@/lib/dati';
import { fermo } from '@/lib/posti';
import { leggi, scrivi } from '@/lib/db';
import { bot, foto as fotoTelegram, gruppoScelto } from '@/lib/telegram';
import { adesso, riapribile } from '@/lib/tempo';

export async function inviaTelegram(f: FormData): Promise<{ errore?: string } | void> {
  const u = await richiediUtente();
  const rid = Number(f.get('ricerca_id')) || 0, aMano = f.get('cosa') === 'a mano';
  const r = await ricerca(rid);
  const [c] = await leggi<{ chiusa_il: string | null }>('SELECT chiusa_il FROM ricerche WHERE id = ?', [rid]);
  if (!r || (r.stato === 'chiusa' && u.ruolo !== 'admin' && !riapribile(c?.chiusa_il))) return { errore: 'Ricerca non disponibile.' };
  if (r.prova && u.ruolo !== 'admin') return { errore: 'È una simulazione: può inviare al gruppo solo un admin.' };
  const no = r.stato === 'aperta' ? await fermo(u, rid) : null;
  if (no) return { errore: no };
  const operatore = String(f.get('operatore') ?? ''), testo = String(f.get('testo') ?? '').replace(/\r\n/g, '\n').trim();
  if (!(await leggi('SELECT 1 FROM operatori_tas WHERE nome = ?', [operatore])).length) return { errore: 'Scegli chi invia dall\'elenco degli operatori TAS 2.' };
  if (!testo) return { errore: 'Il messaggio è vuoto.' };
  // L'avviso si aggiunge qui, cosi' non si puo' togliere correggendo il testo.
  const messaggio = `${r.prova ? '⚠️ PROVA - SIMULAZIONE, dati inventati ⚠️\n\n' : ''}${testo}\n\nInviato da: ${operatore} (TAS 2)`;
  if (messaggio.length > 4000) return { errore: 'Messaggio troppo lungo per Telegram: accorcialo.' };
  let esitoMappa: 'inviata' | 'non arrivata' | null = null;
  if (!aMano) {
    const g = await gruppoScelto();
    if (!g) return { errore: 'Il gruppo Telegram non è ancora collegato: un admin lo sceglie in Impostazioni.' };
    const x = await bot('sendMessage', { chat_id: g.id, text: messaggio, link_preview_options: { is_disabled: true } });
    if (!x.ok) return { errore: x.errore };
    // La mappa segue il testo. Se non parte, il messaggio resta inviato e lo si segnala nell'elenco.
    const mappa = String(f.get('mappa') ?? '');
    if (mappa) esitoMappa = await fotoTelegram(g.id, mappa, r.prova ? '⚠️ PROVA - Mappa della simulazione' : 'Mappa della ricerca') ? 'inviata' : 'non arrivata';
  }
  await scrivi([{ sql: 'INSERT INTO telegram_invii (ricerca_id, quando, utente, operatore, testo, consegna, mappa) VALUES (?,?,?,?,?,?,?)', args: [rid, adesso(), u.firma, operatore, messaggio, aMano ? 'a mano' : 'inviato', esitoMappa] }]);
  revalidatePath('/', 'layout');
}

type Aggiornamento = { message?: { chat: Chat }; my_chat_member?: { chat: Chat } };
type Chat = { id: number; type: string; title?: string };

/** I gruppi in cui il bot e' stato aggiunto di recente. */
export async function cercaGruppi(): Promise<{ errore?: string; gruppi?: { id: number; nome: string }[] }> {
  await richiediUtente(true);
  const x = await bot<Aggiornamento[]>('getUpdates', { allowed_updates: ['message', 'my_chat_member'] });
  if (!x.ok) return { errore: x.errore };
  const trovati = new Map<number, string>();
  for (const a of x.result) { const c = (a.my_chat_member ?? a.message)?.chat; if (c && (c.type === 'group' || c.type === 'supergroup')) trovati.set(c.id, c.title ?? String(c.id)); }
  return { gruppi: [...trovati].map(([id, nome]) => ({ id, nome })) };
}

export async function scegliGruppo(id: number, nome: string): Promise<{ errore?: string }> {
  await richiediUtente(true);
  const x = await bot('sendMessage', { chat_id: id, text: 'Gestionale TAS-TO collegato a questo gruppo.' });
  if (!x.ok) return { errore: x.errore };
  await scrivi([{ sql: "INSERT INTO impostazioni (chiave, valore) VALUES ('telegram_gruppo', ?) ON CONFLICT (chiave) DO UPDATE SET valore = excluded.valore", args: [JSON.stringify({ id, nome })] }]);
  revalidatePath('/', 'layout');
  return {};
}
