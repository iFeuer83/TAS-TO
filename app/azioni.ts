'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import comuni from '../public/comuni.json';
import { apriSessione, chiudiSessione, creaHash, richiediUtente, uguali, verificaHash, type Utente } from '@/lib/auth';
import { leggi, scrivi } from '@/lib/db';
import { ricerca, turni, presenti } from '@/lib/dati';
import { adesso } from '@/lib/tempo';

export type Esito = { errore?: string } | void;

const testo = (f: FormData, k: string) => String(f.get(k) ?? '').replace(/\s+/g, ' ').trim() || null;
const numero = (f: FormData, k: string) => Number(f.get(k)) || 0;
function quando(f: FormData, k: string) {
  const s = String(f.get(k) ?? '').replace('T', ' ').slice(0, 16);
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s : null;
}
const traccia = (u: Utente, azione: string, rif: string | number, dettagli?: unknown) => ({
  sql: 'INSERT INTO modifiche (quando, utente, azione, riferimento, dettagli) VALUES (?,?,?,?,?)',
  args: [adesso(), u.nome, azione, String(rif), dettagli ? JSON.stringify(dettagli) : null]
});
function telefono(s: string | null) {
  if (!s) return null;
  let n = s.replace(/\D/g, '').replace(/^00/, '');
  if (/^393\d{8,9}$/.test(n)) n = n.slice(2);
  return /^3\d{8,9}$/.test(n) || /^0\d{5,10}$/.test(n) ? n : undefined;
}
async function aperta(id: number) {
  const r = await ricerca(id);
  return r?.stato === 'aperta' ? r : null;
}
const CHIUSA = 'La ricerca è chiusa: per modificarla deve riaprirla un admin.';
const aggiorna = () => revalidatePath('/', 'layout');

/* ---------- Accesso ---------- */

export async function accedi(f: FormData): Promise<Esito> {
  const nome = (testo(f, 'nome') ?? '').toLowerCase();
  const password = String(f.get('password') ?? '');
  const [{ n }] = await leggi<{ n: number }>('SELECT COUNT(*) n FROM utenti');
  if (n === 0) {
    const prima = process.env.ADMIN_PASSWORD ?? '';
    if (prima.length < 8) return { errore: 'Imposta su Vercel ADMIN_PASSWORD, con almeno 8 caratteri.' };
    if (nome !== 'admin' || !uguali(Buffer.from(password), Buffer.from(prima))) return { errore: 'Utente o password non corretti.' };
    await scrivi([{ sql: "INSERT OR IGNORE INTO utenti (nome, hash, ruolo) VALUES ('admin', ?, 'admin')", args: [creaHash(prima)] }]);
  }
  const [u] = await leggi<{ id: number; hash: string; falliti: number; bloccato_fino: number }>(
    'SELECT id, hash, falliti, bloccato_fino FROM utenti WHERE nome = ? AND attivo = 1', [nome]);
  if (u && u.bloccato_fino > Date.now()) return { errore: 'Troppi tentativi. Riprova tra un minuto.' };
  if (!u || !verificaHash(password, u.hash)) {
    if (u) await scrivi([{ sql: 'UPDATE utenti SET falliti = falliti + 1, bloccato_fino = ? WHERE id = ?', args: [u.falliti >= 4 ? Date.now() + 60000 : 0, u.id] }]);
    return { errore: 'Utente o password non corretti.' };
  }
  await scrivi([{ sql: 'UPDATE utenti SET falliti = 0, bloccato_fino = 0 WHERE id = ?', args: [u.id] }]);
  await apriSessione(u.id, u.hash);
  redirect('/');
}
export async function esci() { await chiudiSessione(); redirect('/login'); }

/* ---------- Ricerca e turni ---------- */

const CAMPI_TURNO = ['turno_tas', 'telefono_pca', 'canale_uhf', 'canale_vhf', 'turno_servizio', 'funzionario', 'capo_turno', 'operatori_tas2'];

export async function creaRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const comune = testo(f, 'comune'), inizio = quando(f, 'inizio');
  if (!comune || !comuni.includes(comune)) return { errore: 'Scegli il comune dall\'elenco.' };
  if (!inizio) return { errore: 'Indica data e ora di inizio del turno.' };
  const r = await scrivi([
    { sql: 'INSERT INTO ricerche (comune, provincia, localita) VALUES (?,?,?)', args: [comune, comune.match(/\((\w\w)\)$/)?.[1] ?? null, testo(f, 'localita')] },
    { sql: 'INSERT INTO turni (ricerca_id, inizio, turno_tas) VALUES (last_insert_rowid(), ?, ?)', args: [inizio, testo(f, 'turno_tas')] },
    traccia(u, 'ricerca creata', comune)
  ]);
  aggiorna();
  redirect(`/ricerca/${Number(r[0].lastInsertRowid)}`);
}

export async function salvaRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id');
  if (!await aperta(id)) return { errore: CHIUSA };
  const rel = testo(f, 'numero_relazione'), anno = numero(f, 'anno_relazione') || null;
  if (rel && !anno) return { errore: 'Indica anche l\'anno della relazione.' };
  if (rel) {
    const [doppia] = await leggi<{ comune: string }>('SELECT comune FROM ricerche WHERE numero_relazione = ? AND anno_relazione = ? AND id <> ?', [rel, anno, id]);
    if (doppia) return { errore: `La relazione ${rel}/${anno} è già assegnata alla ricerca di ${doppia.comune}.` };
  }
  await scrivi([
    { sql: 'UPDATE ricerche SET localita = ?, numero_relazione = ?, anno_relazione = ? WHERE id = ?', args: [testo(f, 'localita'), rel, rel ? anno : null, id] },
    traccia(u, 'ricerca modificata', id, { rel, anno })
  ]);
  aggiorna();
}

export async function salvaTurno(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id'), rid = numero(f, 'ricerca_id');
  if (!await aperta(rid)) return { errore: CHIUSA };
  const inizio = quando(f, 'inizio'), fine = quando(f, 'fine');
  if (!inizio) return { errore: 'Indica data e ora di inizio.' };
  if (fine && fine <= inizio) return { errore: 'La fine del turno deve essere dopo l\'inizio.' };
  const valori = CAMPI_TURNO.map(c => testo(f, c));
  await scrivi([
    { sql: `UPDATE turni SET inizio = ?, fine = ?, ${CAMPI_TURNO.map(c => `${c} = ?`).join(', ')} WHERE id = ? AND ricerca_id = ?`, args: [inizio, fine, ...valori, id, rid] },
    traccia(u, 'turno modificato', id)
  ]);
  aggiorna();
}

export async function cambiaTurno(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), inizio = quando(f, 'inizio');
  if (!await aperta(rid)) return { errore: CHIUSA };
  const ultimo = (await turni(rid)).at(-1);
  if (!inizio || (ultimo && inizio <= ultimo.inizio)) return { errore: 'Il nuovo turno deve iniziare dopo quello attuale.' };
  const istr = [];
  for (const p of await presenti(rid)) {
    const scelta = f.get(`esito_${p.id}`);
    if (scelta === 'partito') {
      const ora = quando(f, `ora_${p.id}`);
      if (!ora || (p.arrivo && ora < p.arrivo)) return { errore: `Controlla l'ora di partenza di ${p.nominativo}.` };
      istr.push({ sql: 'UPDATE presenze SET partenza = ? WHERE id = ? AND partenza IS NULL', args: [ora, p.id] });
    } else if (scelta === 'verificare') {
      istr.push({ sql: 'UPDATE presenze SET da_controllare = 1, motivi = ? WHERE id = ?', args: [[p.motivi, 'verificare se è ancora presente'].filter(Boolean).join('; '), p.id] });
    } else if (scelta !== 'resta') {
      return { errore: `Manca la scelta per ${p.nominativo}: potrebbe essersi registrato ora. Ricontrolla l'elenco.` };
    }
  }
  if (ultimo && (!ultimo.fine || ultimo.fine > inizio)) istr.push({ sql: 'UPDATE turni SET fine = ? WHERE id = ?', args: [inizio, ultimo.id] });
  await scrivi([...istr,
    { sql: 'INSERT INTO turni (ricerca_id, inizio, turno_tas, telefono_pca, canale_uhf, canale_vhf) VALUES (?,?,?,?,?,?)', args: [rid, inizio, testo(f, 'turno_tas'), ultimo?.telefono_pca ?? null, ultimo?.canale_uhf ?? null, ultimo?.canale_vhf ?? null] },
    traccia(u, 'nuovo turno', rid, { inizio })
  ]);
  aggiorna();
  redirect(`/ricerca/${rid}`);
}

export async function chiudiRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id'), r = await aperta(id);
  if (!r) return { errore: CHIUSA };
  if (!r.numero_relazione) return { errore: 'Per chiudere serve il numero di relazione: inseriscilo e premi Salva.' };
  await scrivi([
    { sql: 'UPDATE turni SET fine = ? WHERE ricerca_id = ? AND fine IS NULL', args: [adesso(), id] },
    { sql: "UPDATE ricerche SET stato = 'chiusa', chiusa_il = ? WHERE id = ?", args: [adesso(), id] },
    traccia(u, 'ricerca chiusa', id)
  ]);
  aggiorna();
}
export async function riapriRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id');
  await scrivi([{ sql: "UPDATE ricerche SET stato = 'aperta', chiusa_il = NULL WHERE id = ?", args: [id] }, traccia(u, 'ricerca riaperta', id)]);
  aggiorna();
}

/* ---------- Soccorritori ---------- */

export async function assegna(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), ids = f.getAll('presenza').map(String);
  if (!await aperta(rid)) return { errore: CHIUSA };
  if (!ids.length) return { errore: 'Seleziona almeno un nominativo.' };
  const scarta = f.get('cosa') === 'scarta';
  await scrivi([
    ...ids.map(id => ({
      sql: `UPDATE presenze SET ${scarta ? 'scartata = 1' : 'ricerca_id = ?'} WHERE id = ? AND ricerca_id IS NULL`,
      args: scarta ? [id] : [rid, id]
    })),
    traccia(u, scarta ? 'registrazioni scartate' : 'registrazioni assegnate', rid, ids)
  ]);
  aggiorna();
}

export async function salvaPresenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = testo(f, 'id');
  if (!await aperta(rid)) return { errore: CHIUSA };
  const nominativo = testo(f, 'nominativo')?.toUpperCase();
  const cellulare = telefono(testo(f, 'cellulare'));
  const arrivo = quando(f, 'arrivo'), partenza = quando(f, 'partenza');
  if (!nominativo) return { errore: 'Manca il nominativo.' };
  if (cellulare === undefined) return { errore: 'Il cellulare non è valido. Se non lo conosci, lascia vuoto.' };
  if (!arrivo) return { errore: 'Indica l\'ora di arrivo.' };
  if (partenza && partenza < arrivo) return { errore: 'La partenza è prima dell\'arrivo.' };
  const valori = [nominativo, testo(f, 'grado')?.toUpperCase() ?? null, testo(f, 'ente'), testo(f, 'specializzazione'), testo(f, 'provenienza'), cellulare, arrivo, partenza];
  if (id) {
    const [prima] = await leggi<Record<string, unknown>>('SELECT nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, partenza FROM presenze WHERE id = ? AND ricerca_id = ?', [id, rid]);
    if (!prima) return { errore: 'Nominativo non trovato in questa ricerca.' };
    await scrivi([
      { sql: 'UPDATE presenze SET nominativo=?, grado=?, ente=?, specializzazione=?, provenienza=?, cellulare=?, arrivo=?, partenza=?, da_controllare=0, motivi=NULL WHERE id=? AND ricerca_id=?', args: [...valori, id, rid] },
      { sql: "UPDATE risposte_modulo SET stato = 'risolta' WHERE stato = 'da_controllare' AND id = (SELECT risposta_arrivo FROM presenze WHERE id = ?)", args: [id] },
      traccia(u, 'soccorritore modificato', id, { prima })
    ]);
  } else {
    const nuovo = `m-${randomUUID()}`;
    await scrivi([
      { sql: "INSERT INTO presenze (nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, partenza, id, ricerca_id, origine) VALUES (?,?,?,?,?,?,?,?,?,?,'manuale')", args: [...valori, nuovo, rid] },
      traccia(u, 'soccorritore inserito', nuovo)
    ]);
  }
  aggiorna();
}

/** Riporta il nominativo tra quelli in attesa. */
export async function togliPresenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = testo(f, 'id');
  if (!await aperta(rid)) return { errore: CHIUSA };
  await scrivi([{ sql: 'UPDATE presenze SET ricerca_id = NULL WHERE id = ? AND ricerca_id = ?', args: [id, rid] }, traccia(u, 'soccorritore tolto dalla ricerca', id ?? '')]);
  aggiorna();
}

export async function risolviPartenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), risposta = testo(f, 'risposta'), presenza = testo(f, 'presenza'), ora = quando(f, 'ora');
  if (!await aperta(rid)) return { errore: CHIUSA };
  const chiudi = { sql: "UPDATE risposte_modulo SET stato = 'risolta' WHERE id = ?", args: [risposta] };
  if (f.get('cosa') === 'ignora') {
    await scrivi([chiudi, traccia(u, 'partenza ignorata', risposta ?? '')]);
  } else {
    if (!presenza) return { errore: 'Scegli a chi si riferisce la partenza.' };
    const [p] = await leggi<{ arrivo: string | null }>('SELECT arrivo FROM presenze WHERE id = ? AND ricerca_id = ? AND partenza IS NULL', [presenza, rid]);
    if (!p) return { errore: 'Questa persona risulta già partita.' };
    if (!ora || (p.arrivo && ora < p.arrivo)) return { errore: `L'ora di partenza deve essere dopo l'arrivo (${p.arrivo?.slice(11)}).` };
    await scrivi([
      { sql: 'UPDATE presenze SET partenza = ?, risposta_partenza = ? WHERE id = ? AND partenza IS NULL', args: [ora, risposta, presenza] },
      chiudi, traccia(u, 'partenza abbinata', presenza, { risposta, ora })
    ]);
  }
  aggiorna();
}

/* ---------- Utenti (solo admin) ---------- */

export async function creaUtente(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const nome = testo(f, 'nome')?.toLowerCase(), password = String(f.get('password') ?? '');
  if (!nome) return { errore: 'Manca il nome utente.' };
  if (password.length < 8) return { errore: 'La password deve avere almeno 8 caratteri.' };
  if ((await leggi('SELECT 1 FROM utenti WHERE nome = ?', [nome])).length) return { errore: 'Esiste già un utente con questo nome.' };
  await scrivi([{ sql: 'INSERT INTO utenti (nome, hash, ruolo) VALUES (?,?,?)', args: [nome, creaHash(password), f.get('ruolo') === 'admin' ? 'admin' : 'operatore'] }, traccia(u, 'utente creato', nome)]);
  aggiorna();
}
export async function modificaUtente(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id'), password = String(f.get('password') ?? '');
  if (f.get('cosa') === 'password') {
    if (password.length < 8) return { errore: 'La password deve avere almeno 8 caratteri.' };
    const hash = creaHash(password);
    await scrivi([{ sql: 'UPDATE utenti SET hash = ?, falliti = 0, bloccato_fino = 0 WHERE id = ?', args: [hash, id] }, traccia(u, 'password cambiata', id)]);
    if (id === u.id) await apriSessione(id, hash);
  } else {
    if (id === u.id) return { errore: 'Non puoi disattivare il tuo stesso accesso.' };
    await scrivi([{ sql: 'UPDATE utenti SET attivo = 1 - attivo WHERE id = ?', args: [id] }, traccia(u, 'utente attivato/disattivato', id)]);
  }
  aggiorna();
}
