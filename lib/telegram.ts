import 'server-only';
import { leggiCoordinate } from './coordinate';
import { RIFERIMENTI } from './riferimenti';
import { chiusura, cronologico, type Ricerca, type Turno } from './dati';
import { leggi } from './db';
import { CODICI, nomeMotivo } from './esito';
import { luogo } from './luogo';
import { METEO_IGNOTO, testoLuce } from './meteo';
import { nomeSquadra } from './squadre';
import { adesso, dataOra, oreTra, riapribile } from './tempo';

/** Ogni quante ore l'app ricorda di aggiornare il gruppo. */
export const ORE_AGGIORNAMENTO = 4;

/** Link che apre il punto in Google Maps; vuoto se le coordinate non si leggono. */
export function mappa(coordinate?: string | null) {
  const p = leggiCoordinate(coordinate);
  return p ? `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(6)},${p.lon.toFixed(6)}` : '';
}

export type Invio = { id: number; quando: string; operatore: string; testo: string; consegna: string; mappa: string | null };
export const invii = (id: number) => leggi<Invio>('SELECT id, quando, operatore, testo, consegna, mappa FROM telegram_invii WHERE ricerca_id = ? ORDER BY id DESC', [id]);

/** Perche' e' il momento di aggiornare il gruppo; null se non serve. */
export async function daInviare(r: Ricerca): Promise<string | null> {
  if (r.prova) return null;
  const [x] = await leggi<{ ultimo: string | null; chiusa_il: string | null; importanti: number; riaperta: number }>(
    `WITH u AS (SELECT MAX(quando) q FROM telegram_invii WHERE ricerca_id = ?1)
     SELECT (SELECT q FROM u) ultimo, chiusa_il,
       (SELECT COUNT(*) FROM cronologico WHERE ricerca_id = ?1 AND importante = 1 AND annullata = 0 AND inserita_il > COALESCE((SELECT q FROM u), '')) importanti,
       (SELECT COUNT(*) FROM chiusure WHERE ricerca_id = ?1 AND riaperta_il > COALESCE((SELECT q FROM u), '')) riaperta
     FROM ricerche WHERE id = ?1`, [r.id]);
  if (r.stato === 'chiusa') return riapribile(x.chiusa_il) && x.chiusa_il! > (x.ultimo ?? '') ? 'Comunica al gruppo la chiusura della ricerca' : null;
  if (x.riaperta) return 'Comunica al gruppo la riapertura della ricerca';
  if (x.importanti) return 'Novità importanti da comunicare al gruppo';
  const da = x.ultimo ?? r.inizio;
  return da && oreTra(da, adesso()) >= ORE_AGGIORNAMENTO ? `Aggiornamento da inviare: ${x.ultimo ? `l'ultimo è del ${dataOra(x.ultimo)}` : 'nessun messaggio ancora inviato'}` : null;
}

type Intervenuto = { ente: string | null; specializzazione: string | null; partenza: string | null };
/** Una riga per ente: ✅ se c'e' ancora qualcuno, ❌ se hanno lasciato tutti. Per i VVF anche le specialita', senza numeri. */
export function righeEnti(tutti: Intervenuto[]) {
  const gruppi = (righe: Intervenuto[], nome: (p: Intervenuto) => string | null) => {
    const m = new Map<string, number>();
    for (const p of righe) { const k = nome(p); if (k) m.set(k, (m.get(k) ?? 0) + (p.partenza ? 0 : 1)); }
    return [...m].sort(([a, x], [b, y]) => Number(!x) - Number(!y) || a.localeCompare(b, 'it'));
  };
  // Chi e' generico non si elenca; "Drago" e' il nome usato dai VVF per l'elicottero.
  const specialita = (p: Intervenuto) => (!p.specializzazione || ['ALTRI', 'Non indicata', 'Unità SAR'].includes(p.specializzazione) ? null
    : p.specializzazione === 'Elicottero VVF' ? 'Drago' : p.specializzazione.replace(/ VVF$/, ''));
  const segno = (n: number) => (n ? '✅' : '❌');
  return gruppi(tutti, p => p.ente ?? 'Altri').sort((a, b) => b[1] - a[1]).map(([e, n]) => {
    const s = e === 'Vigili del Fuoco' ? gruppi(tutti.filter(p => p.ente === e), specialita) : [];
    return `${segno(n)} ${e}: ${n || 'ha lasciato'}${s.length ? ` (${s.map(([x, k]) => `${segno(k)} ${x}`).join(', ')})` : ''}`;
  });
}

/** Testo proposto. Solo numeri e sigle: nessun nominativo ne' cellulare. */
export async function bozza(r: Ricerca, t: Turno) {
  const [c, eventi, ultimo, squadre, tutti] = await Promise.all([
    chiusura(r.id), cronologico(r.id), invii(r.id),
    leggi<{ tipo: string; numero: string | null; missione: string | null; uscita: string | null; rientro: string | null; esito: string | null }>(
      'SELECT tipo, numero, (SELECT tipo || numero FROM missioni WHERE id = squadre.missione_id) missione, uscita, rientro, esito FROM squadre WHERE ricerca_id = ? ORDER BY progressivo', [r.id]),
    leggi<Intervenuto>('SELECT ente, specializzazione, partenza FROM presenze WHERE ricerca_id = ? AND scartata = 0', [r.id])]);
  const chiusa = r.stato === 'chiusa', ora = adesso();
  const fuori = squadre.filter(s => s.uscita && !s.rientro), battute = [...new Set(squadre.filter(s => s.esito === 'battuta' && s.missione).map(s => s.missione))];
  const righe = [
    chiusa ? '✅ RICERCA CHIUSA' : '🔴 RICERCA IN CORSO',
    `${r.comune}${r.localita ? `, ${r.localita}` : ''}`,
    `Aggiornamento del ${dataOra(ora)}${t.turno_tas ? `, turno TAS ${t.turno_tas}` : ''}`,
  ];
  if (chiusa && c.motivo) {
    righe.push('', c.motivo === 'ritrovamento' ? `PERSONA RITROVATA: INDIA ${c.codice}, ${CODICI[c.codice!]?.[1].toLowerCase()}` : `Chiusura: ${nomeMotivo(c.motivo).toLowerCase()}`);
    if (c.motivo === 'ritrovamento') {
      righe.push(`Ore ${dataOra(c.ritrovata_il)}`);
      if (mappa(c.ritrovata_dove)) righe.push(`Punto del ritrovamento: ${mappa(c.ritrovata_dove)}`);
    }
  }
  righe.push('', chiusa ? `Soccorritori intervenuti: ${tutti.length}` : `Personale presente: ${tutti.filter(p => !p.partenza).length} (intervenuti in tutto: ${tutti.length})`);
  if (!chiusa && tutti.length) righe.push('✅ sul posto   ❌ ha lasciato', ...righeEnti(tutti));
  if (!chiusa) {
    righe.push('', `Squadre in attività: ${fuori.length}, rientrate: ${squadre.filter(s => s.rientro).length}, in preparazione: ${squadre.filter(s => !s.uscita).length}`);
    if (fuori.length) righe.push(`Fuori: ${fuori.map(s => `${nomeSquadra(s)}${s.missione ? ` (${s.missione})` : ''}`).join(', ')}`);
  }
  if (battute.length) righe.push(`Battute: ${battute.join(', ')}`);
  const nuovi = eventi.filter(e => e.importante && !e.annullata && (!ultimo[0] || e.quando >= ultimo[0].quando));
  if (nuovi.length) righe.push('', 'Da segnalare:', ...nuovi.map(rigaEvento));
  if (!chiusa) for (const [k, sigla, nome] of RIFERIMENTI) if (mappa(r[k])) righe.push('', `${nome} (${sigla}): ${mappa(r[k])}`);
  // Le previsioni le chiede il browser, che sostituisce la riga METEO_IGNOTO.
  const qua = luogo(r);
  if (!chiusa) righe.push('', METEO_IGNOTO, ...(qua ? [testoLuce(ora, qua)] : []));
  if (!chiusa && t.telefono_pca) righe.push('', `Telefono PCA: ${t.telefono_pca}`);
  return {
    testo: righe.join('\n'),
    aggiunte: eventi.filter(e => !e.annullata && !e.origine && !nuovi.includes(e)).slice(-8).reverse().map(e => ({ id: e.id, riga: rigaEvento(e) }))
  };
}
function rigaEvento(e: { quando: string; evento: string; coordinate1: string | null; coordinate2: string | null }) {
  const dove = mappa([e.coordinate1, e.coordinate2].filter(Boolean).join(' '));
  return `• ${e.quando.slice(11)} ${e.evento}${dove ? `\n  ${dove}` : ''}`;
}

/** Chiamata al bot. Il codice resta solo nelle variabili di Vercel e non compare mai negli errori. */
export async function bot<T>(metodo: string, corpo: object, variabile = 'TELEGRAM_TOKEN'): Promise<{ ok: true; result: T } | { ok: false; errore: string }> {
  const token = process.env[variabile]?.trim();
  if (!token) return { ok: false, errore: 'Manca il codice del bot: va inserito su Vercel come ' + variabile + '.' };
  try {
    const x = await fetch(`https://api.telegram.org/bot${token}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), cache: 'no-store', signal: AbortSignal.timeout(10000) });
    const j = await x.json() as { ok: boolean; result: T; description?: string };
    return j.ok ? { ok: true, result: j.result } : { ok: false, errore: x.status === 401 ? `Telegram non riconosce il codice del bot (${variabile}).` : `Telegram ha risposto: ${j.description ?? x.status}` };
  } catch {
    return { ok: false, errore: 'Telegram non risponde. Controlla nel gruppo se il messaggio è arrivato prima di riprovare.' };
  }
}
export const gruppo = async () => (await leggi<{ valore: string }>("SELECT valore FROM impostazioni WHERE chiave = 'telegram_gruppo'"))[0];
export async function gruppoScelto() {
  const g = await gruppo();
  return g ? JSON.parse(g.valore) as { id: number; nome: string } : null;
}

/** Invia al gruppo un'immagine JPEG arrivata dal browser come testo "data:"; false se non parte. */
export async function foto(chat: number, dati: string, didascalia: string) {
  const token = process.env.TELEGRAM_TOKEN?.trim(), inizio = 'data:image/jpeg;base64,';
  if (!token || !dati.startsWith(inizio) || dati.length > 950000) return false;
  const corpo = new FormData();
  corpo.set('chat_id', String(chat)); corpo.set('caption', didascalia);
  corpo.set('photo', new Blob([Buffer.from(dati.slice(inizio.length), 'base64')], { type: 'image/jpeg' }), 'mappa.jpg');
  try {
    const x = await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: 'POST', body: corpo, cache: 'no-store', signal: AbortSignal.timeout(20000) });
    return (await x.json() as { ok: boolean }).ok;
  } catch {
    return false;
  }
}
