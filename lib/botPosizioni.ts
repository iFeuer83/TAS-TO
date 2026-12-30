import 'server-only';
import { maiuscolo } from './maiuscole';
import { squadreAttive } from './dati';
import { leggi, scrivi } from './db';
import { cifre, presentiOra, type Posizione, type Presente } from './posizioni';
import { nomeSquadra } from './squadre';
import { bot, gruppoScelto, mappa } from './telegram';
import { adesso } from './tempo';

export type Messaggio = {
  chat: { id: number; type: string }; from?: { id: number }; date?: number; edit_date?: number; text?: string; caption?: string;
  contact?: { phone_number: string; user_id?: number };
  location?: { latitude: number; longitude: number; live_period?: number; horizontal_accuracy?: number };
  photo?: { file_id: string }[]; document?: { file_id: string; mime_type?: string };
};
type Chat = Posizione & { avvisato: number; stato: string | null };

const TASTI = { attiva: '📍 Attiva posizione', ferma: '⏹ Ferma posizione', segnala: '🔎 Reperto o punto di interesse', sos: '🆘 SOS', si: '🆘 SÌ, mi serve aiuto', annulla: 'Annulla', fine: '✅ Fine' };
const tastiera = (righe: (string | object)[][], persistente = true) => ({ keyboard: righe.map(r => r.map(x => typeof x === 'string' ? { text: x } : x)), resize_keyboard: true, is_persistent: persistente });
const MENU = tastiera([[TASTI.attiva, TASTI.ferma], [TASTI.segnala], [TASTI.sos]]);
const manda = (testo: string) => ({ text: testo, request_location: true });

const ATTIVA = 'Per farti seguire:\n1. tocca la graffetta 📎 qui sotto\n2. scegli "Posizione"\n3. scegli "Condividi posizione in tempo reale"\n4. scegli "Fino alla disattivazione" (o 8 ore)\n\nPoi puoi mettere il telefono in tasca.';
const FERMA = 'Per fermare la posizione: tocca in questa chat la mappa che hai condiviso, oppure la barra in alto, e scegli "Interrompi condivisione".';
const AIUTO = 'USA SUBITO LA RADIO o chiama l\'UCL. Questo messaggio funziona solo con la rete dati e se un operatore lo sta guardando.';

export const rispondi = (chat: number, text: string, reply_markup: object = MENU) => bot('sendMessage', { chat_id: chat, text, reply_markup }, 'TELEGRAM_LOCATOR_TOKEN');
const stato = (chat: number, x: string | null) => scrivi([{ sql: 'UPDATE localizzazioni SET stato = ? WHERE chat_id = ?', args: [x, chat] }]);
const punto = (lat: number, lon: number) => `${lat.toFixed(6)}, ${lon.toFixed(6)}`;

async function squadraDi(p: Presente) {
  const s = (await squadreAttive(p.ricerca_id)).find(x => x.componenti.some(c => c.presenza_id === p.id));
  return s ? nomeSquadra(s) : null;
}

/** Gli SOS vanno anche al gruppo dei coordinatori; nelle simulazioni no, per non allarmare con prove. */
async function alGruppo(p: Presente, testo: string) {
  const [r] = await leggi<{ prova: number }>('SELECT prova FROM ricerche WHERE id = ?', [p.ricerca_id]);
  const g = r?.prova ? null : await gruppoScelto();
  if (g) await bot('sendMessage', { chat_id: g.id, text: testo });
}

/** La riga del cronologico non porta nominativi nel testo: il cronologico puo' finire nei messaggi al gruppo. */
async function alCronologico(sid: number) {
  const [s] = await leggi<{ ricerca_id: number; nominativo: string; squadra: string | null; tipo: string; quando: string; lat: number | null; lon: number | null; testo: string | null; foto: string | null }>('SELECT * FROM segnalazioni WHERE id = ?', [sid]);
  const evento = `${s.tipo}${s.squadra ? ` segnalato da ${s.squadra}` : ''}${s.testo ? `: ${s.testo}` : ''}${s.foto ? ' (con foto)' : ''}`;
  const dove = s.lat === null ? null : punto(s.lat, s.lon!), origine = `segnalazione:${sid}`;
  const [e] = await leggi<{ id: number }>('SELECT id FROM cronologico WHERE ricerca_id = ? AND origine = ?', [s.ricerca_id, origine]);
  await scrivi([e
    ? { sql: 'UPDATE cronologico SET evento = ?, coordinate1 = ? WHERE id = ?', args: [evento, dove, e.id] }
    : { sql: 'INSERT INTO cronologico (ricerca_id, origine, quando, chi, evento, coordinate1, inserita_da, inserita_il, importante) VALUES (?,?,?,?,?,?,?,?,1)', args: [s.ricerca_id, origine, s.quando, s.nominativo, evento, dove, 'bot Telegram', adesso()] }]);
}

const SCELTA = tastiera([['Reperto', 'Punto di interesse'], [TASTI.annulla], [TASTI.sos]]);
const CAMBIA = '🔁 Cambia Reperto / Punto';
const DETTAGLI = tastiera([[manda('📍 Invia il punto'), TASTI.fine], [CAMBIA, TASTI.segnala], [TASTI.sos]]);

async function aggiungi(id: number, foto?: string, testo?: string) {
  await scrivi([
    ...(foto ? [{ sql: "UPDATE segnalazioni SET foto = COALESCE(foto || ' ', '') || ? WHERE id = ?", args: [foto, id] }, { sql: "UPDATE segnalazioni SET presa_il = NULL, presa_da = NULL WHERE id = ? AND tipo <> 'SOS'", args: [id] }] : []),
    ...(testo ? [{ sql: "UPDATE segnalazioni SET testo = substr(COALESCE(testo || ' ', '') || ?, 1, 500) WHERE id = ?", args: [maiuscolo(testo), id] }] : [])
  ]);
  await alCronologico(id);
}

async function nuova(p: Presente, tipo: string, lat: number | null, lon: number | null) {
  const squadra = await squadraDi(p);
  const [r] = await scrivi([{ sql: 'INSERT INTO segnalazioni (ricerca_id, presenza_id, nominativo, squadra, tipo, quando, lat, lon) VALUES (?,?,?,?,?,?,?,?)', args: [p.ricerca_id, p.id, p.nominativo, squadra, tipo, adesso(), lat, lon] }]);
  const sid = Number(r.lastInsertRowid);
  await alCronologico(sid);
  return { sid, squadra };
}

/** Diario tecnico: che cosa e' arrivato e l'eventuale errore. Nessun contenuto dei messaggi. */
export async function ricevi(m: Messaggio, modificato: boolean) {
  const cosa = m.contact ? 'numero' : m.location ? (m.location.live_period || modificato ? 'diretta' : 'punto') : m.photo ? 'foto' : m.document ? 'file'
    : m.text && Object.values(TASTI).includes(m.text) ? m.text : m.text === 'Reperto' || m.text === 'Punto di interesse' ? m.text : m.text ? 'testo' : 'altro';
  let errore: string | null = null, stato: string | null = null;
  try {
    stato = (await leggi<{ stato: string | null }>('SELECT stato FROM localizzazioni WHERE chat_id = ?', [m.chat.id]))[0]?.stato?.replace(/^scelta:.*/, 'scelta+foto') ?? null;
    await gestisci(m, modificato);
  } catch (e) {
    errore = String(e).slice(0, 300);
    console.error('bot posizioni', errore);
    if (!modificato) await rispondi(m.chat.id, 'Non sono riuscito a registrare. Riprova; se non funziona avvisa via radio.');
  }
  // Gli aggiornamenti della diretta sono troppi: si annotano solo se qualcosa va storto.
  await scrivi([{ sql: 'UPDATE localizzazioni SET vista = ? WHERE chat_id = ?', args: [adesso(), m.chat.id] }]).catch(() => {});
  if (errore || !modificato) await scrivi([{ sql: 'INSERT INTO bot_eventi (quando, chat_id, cosa, stato, errore) VALUES (?,?,?,?,?)', args: [adesso(), m.chat.id, cosa, stato, errore] }]).catch(() => {});
}

async function gestisci(m: Messaggio, modificato: boolean) {
  // Solo chat private: nei gruppi il bot non ascolta.
  if (m.chat.type !== 'private') return;
  const chat = m.chat.id;
  const [c] = await leggi<Chat>('SELECT * FROM localizzazioni WHERE chat_id = ?', [chat]);
  const testo = m.text?.trim();

  if (m.contact) {
    // Vale solo il numero del proprio account, non un contatto inoltrato.
    if (m.contact.user_id !== m.from?.id) return void await rispondi(chat, 'Usa il pulsante "Condividi il mio numero".');
    await scrivi([{ sql: 'INSERT INTO localizzazioni (chat_id, telefono) VALUES (?,?) ON CONFLICT (chat_id) DO UPDATE SET telefono = excluded.telefono, abbinato = NULL, avvisato = 0, stato = NULL', args: [chat, m.contact.phone_number] }]);
    const noto = (await presentiOra()).some(p => cifre(p.cellulare) === cifre(m.contact!.phone_number));
    return void await rispondi(chat, `${noto ? '✅ Registrazione trovata.' : 'Il tuo numero non risulta ancora tra i presenti: avvisa l\'operatore all\'UCL.'}\n\nAdesso tocca "${TASTI.attiva}".`);
  }
  if (!c) {
    if (modificato) return;
    return void await rispondi(chat, 'Gestionale TAS-TO, Vigili del Fuoco di Torino.\nPer iniziare premi il pulsante qui sotto.\nCondividendo numero e posizione acconsenti a che posizione e percorso siano registrati e conservati per l\'attività di soccorso. Puoi interrompere quando vuoi.',
      tastiera([[{ text: '📱 Condividi il mio numero', request_contact: true }]], false));
  }
  const p = (await presentiOra()).find(x => cifre(x.cellulare) === cifre(c.abbinato ?? c.telefono));
  if (!p) {
    // Chi non e' (piu') presente in una ricerca aperta non viene registrato.
    await scrivi([{ sql: 'UPDATE localizzazioni SET lat = NULL, lon = NULL, precisione = NULL, aggiornata = NULL, in_diretta = 0, avvisato = 1, stato = NULL WHERE chat_id = ?', args: [chat] }]);
    if (!c.avvisato || !modificato) await rispondi(chat, `Non risulti presente in una ricerca aperta: nulla viene registrato. Se condividi la posizione puoi interromperla.${testo === TASTI.sos || testo === TASTI.si ? '\n\nSe ti serve aiuto chiama il 112.' : ''}`);
    return;
  }
  const [aperta, dettaglio] = (c.stato ?? '').split(':');

  const l = m.location;
  if (l) {
    // Punto inviato con il pulsante: non e' la diretta, che ha live_period o arriva come modifica.
    if (!l.live_period && !modificato && (aperta === 'dettagli' || aperta === 'sos')) {
      const id = Number(dettaglio);
      await scrivi([{ sql: 'UPDATE segnalazioni SET lat = ?, lon = ? WHERE id = ?', args: [l.latitude, l.longitude, id] }]);
      await alCronologico(id);
      if (aperta === 'sos') {
        await alGruppo(p, `🆘 Posizione dell'SOS di ${p.nominativo}:\n${mappa(punto(l.latitude, l.longitude))}`);
        await stato(chat, null);
        return void await rispondi(chat, `Posizione inviata. ${AIUTO}`);
      }
      return void await rispondi(chat, `📍 Punto registrato. Aggiungi foto o descrizione, oppure tocca "${TASTI.fine}".`, DETTAGLI);
    }
    const diretta = !!l.live_period;
    const secondi = m.edit_date ?? m.date ?? Math.floor(Date.now() / 1000);
    await scrivi([
      { sql: 'UPDATE localizzazioni SET lat = ?, lon = ?, precisione = ?, aggiornata = ?, in_diretta = ?, avvisato = 0 WHERE chat_id = ?', args: [l.latitude, l.longitude, l.horizontal_accuracy ?? null, adesso(), diretta ? 1 : 0, chat] },
      // Nel percorso entrano solo i punti della diretta abbastanza precisi.
      ...(diretta && (l.horizontal_accuracy ?? 0) <= 150 ? [{ sql: 'INSERT OR IGNORE INTO tracce (ricerca_id, presenza_id, minuto, lat, lon) VALUES (?,?,?,?,?)', args: [p.ricerca_id, p.id, Math.floor(secondi / 60), l.latitude, l.longitude] }] : [])
    ]);
    if (!modificato) await rispondi(chat, diretta ? '✅ Ti vediamo. Metti pure il telefono in tasca.' : `Ho ricevuto una posizione fissa. Per farti seguire tocca "${TASTI.attiva}".`);
    return;
  }
  if (modificato) return;

  async function registra(foto: string | undefined, tipo: string, descrizione?: string) {
    // Si parte dall'ultima posizione in diretta, se c'e': foto, testo e punto arrivano in qualunque ordine.
    const diretta = c.in_diretta && c.lat !== null;
    const { sid } = await nuova(p!, tipo, diretta ? c.lat : null, diretta ? c.lon : null);
    if (foto || descrizione) await aggiungi(sid, foto, descrizione);
    await stato(chat, `dettagli:${sid}`);
    await rispondi(chat, `✅ ${tipo} registrato${foto ? ' con la foto' : ''}${diretta ? ' dove ti trovi ora' : ''}.\n${diretta ? 'Se il punto è un altro, tocca' : 'Tocca'} "📍 Invia il punto". Puoi mandare altre foto e una descrizione, poi "${TASTI.fine}".`, DETTAGLI);
  }
  const immagine = m.photo?.[m.photo.length - 1].file_id ?? (m.document?.mime_type?.startsWith('image/') ? m.document.file_id : undefined);
  const scritto = testo && !Object.values(TASTI).includes(testo) && testo !== CAMBIA ? testo : m.caption?.trim();
  if (aperta === 'dettagli' && (immagine || (scritto && !/^(reperto|punto( di interesse)?)$/i.test(scritto)))) {
    const id = Number(dettaglio);
    await aggiungi(id, immagine, scritto);
    return void await rispondi(chat, `${immagine ? '📷 Foto aggiunta' : 'Descrizione aggiunta'} alla segnalazione in corso.\nPer un altro reperto o punto tocca "${TASTI.segnala}". Se hai finito, "${TASTI.fine}".`, DETTAGLI);
  }
  // Una foto si registra sempre subito, anche se non si e' scelto nulla: il tipo si cambia dopo.
  if (immagine) return void await registra(immagine, /punto/i.test(scritto ?? '') ? 'Punto di interesse' : 'Reperto', scritto);
  if (testo === CAMBIA && aperta === 'dettagli') {
    await scrivi([{ sql: "UPDATE segnalazioni SET tipo = CASE tipo WHEN 'Reperto' THEN 'Punto di interesse' WHEN 'Punto di interesse' THEN 'Reperto' ELSE tipo END WHERE id = ?", args: [Number(dettaglio)] }]);
    await alCronologico(Number(dettaglio));
    return void await rispondi(chat, 'Tipo cambiato.', DETTAGLI);
  }
  if (testo === TASTI.sos) {
    await stato(chat, 'conferma');
    return void await rispondi(chat, 'Confermi la richiesta di aiuto?', tastiera([[TASTI.si], [TASTI.annulla]]));
  }
  if (testo === TASTI.si && aperta === 'conferma') {
    // L'allarme parte subito con l'ultima posizione nota, anche se poi il punto non arriva.
    const { sid, squadra } = await nuova(p, 'SOS', c.in_diretta ? c.lat : null, c.in_diretta ? c.lon : null);
    await stato(chat, `sos:${sid}`);
    await alGruppo(p, `🆘 SOS da ${p.nominativo}${squadra ? ` (${squadra})` : ''}, ore ${adesso().slice(11)}${c.in_diretta && c.lat !== null ? `\nUltima posizione: ${mappa(punto(c.lat, c.lon!))}` : ''}`);
    return void await rispondi(chat, `SOS registrato. ${AIUTO}\n\nOra tocca "📍 Invia dove sono".`, tastiera([[manda('📍 Invia dove sono')], [TASTI.annulla]]));
  }
  if (testo === TASTI.segnala) {
    await stato(chat, 'scelta');
    return void await rispondi(chat, 'Cosa vuoi segnalare?', SCELTA);
  }
  // Dopo "Reperto o punto di interesse" va bene anche scrivere: un testo qualsiasi diventa la descrizione.
  if (aperta === 'scelta' && scritto) {
    const tipo = /punto/i.test(scritto) ? 'Punto di interesse' : 'Reperto';
    return void await registra(undefined, tipo, /^(reperto|punto( di interesse)?)$/i.test(scritto) ? undefined : scritto);
  }
  await stato(chat, null);
  await rispondi(chat, testo === TASTI.attiva ? ATTIVA : testo === TASTI.ferma ? FERMA
    : testo === TASTI.fine ? 'Segnalazione completata, grazie.' : testo === TASTI.annulla ? (aperta === 'sos' ? 'L\'SOS resta registrato: avvisa via radio se è tutto a posto.' : 'Annullato.') : 'Usa i pulsanti qui sotto.');
}
