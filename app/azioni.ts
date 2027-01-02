'use server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import comuni from '../public/comuni.json';
import { apriSessione, chiudiSessione, creaHash, riconosciPc, richiediUtente, segnaConsulta, uguali, utenteCorrente, verificaHash, type Utente } from '@/lib/auth';
import { leggi, scrivi } from '@/lib/db';
import { ESEMPI, leggiCoordinate, salvabile } from '@/lib/coordinate';
import { ORFANE, REGISTRATA, SENZA_RICERCA, ricerca, simulazione, squadra, turni, presenti } from '@/lib/dati';
import { MAX_COMPONENTI, MISSIONI, nomeSquadra, PROPRIO, prossima, pulisciGps, TAPPE, TIPI, type Orari, type Squadra, type Tappa } from '@/lib/squadre';
import { CANALI_VHF, CODICI, MOTIVI, nomeCodice, nomeMotivo, RIAPERTURE, TURNI_TAS } from '@/lib/esito';
import { RIFERIMENTI } from '@/lib/riferimenti';
import { scollegaNonPresenti } from '@/lib/posizioni';
import { maiuscolo } from '@/lib/maiuscole';
import { chiaveNome } from '@/lib/nomi';
import { nomiTurno, POSTAZIONI } from '@/lib/postazioni';
import { CHIUSA, fermo, firmato, occupati } from '@/lib/posti';
import { faiArrivare, inventa } from '@/lib/simulazione';
import { adesso, dataOra, ORE_RECENTI, ORE_RIAPERTURA, riapribile } from '@/lib/tempo';

export type Esito = { errore?: string } | void;

const testo = (f: FormData, k: string) => String(f.get(k) ?? '').replace(/\s+/g, ' ').trim() || null;
const numero = (f: FormData, k: string) => Number(f.get(k)) || 0;
function quando(f: FormData, k: string) {
  const s = String(f.get(k) ?? '').replace('T', ' ').slice(0, 16);
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s) ? s : null;
}
const traccia = (u: Utente, azione: string, rif: string | number, dettagli?: unknown) => ({
  sql: 'INSERT INTO modifiche (quando, utente, azione, riferimento, dettagli) VALUES (?,?,?,?,?)',
  args: [adesso(), u.firma, azione, String(rif), dettagli ? JSON.stringify(dettagli) : null]
});
function telefono(s: string | null) {
  if (!s) return null;
  let n = s.replace(/\D/g, '').replace(/^00/, '');
  if (/^393\d{8,9}$/.test(n)) n = n.slice(2);
  return /^3\d{8,9}$/.test(n) || /^0\d{5,10}$/.test(n) ? n : undefined;
}
const aggiorna = () => revalidatePath('/', 'layout');

/** Riga automatica del cronologico. Con la stessa origine aggiorna quella esistente, senza toccarne il testo corretto a mano. */
const evento = (u: Utente, ricercaId: number | 'nuova', origine: string, q: string, chi: string, testoEvento: string, dove: string | null = null, riscrivi = false) => ({
  sql: `INSERT INTO cronologico (ricerca_id, origine, quando, chi, evento, coordinate1, inserita_da, inserita_il) VALUES (${ricercaId === 'nuova' ? '(SELECT MAX(id) FROM ricerche)' : '?'},?,?,?,?,?,?,?)
    ON CONFLICT (ricerca_id, origine) DO UPDATE SET quando = excluded.quando, annullata = 0${riscrivi ? ', evento = excluded.evento, coordinate1 = excluded.coordinate1' : ''}`,
  args: [...(ricercaId === 'nuova' ? [] : [ricercaId]), origine, q, chi, testoEvento, dove, u.firma, adesso()]
});
const annullaAutomatico = (ricercaId: number, origine: string) => ({ sql: 'UPDATE cronologico SET annullata = 1 WHERE ricerca_id = ? AND origine = ?', args: [ricercaId, origine] });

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
  await riconosciPc();
  redirect('/');
}
export async function esci() {
  // Chi esce libera la sua postazione.
  const u = await utenteCorrente();
  if (u?.pc) await scrivi([{ sql: 'DELETE FROM postazioni WHERE pc = ?', args: [u.pc] }]);
  await chiudiSessione();
  redirect('/login');
}

/* ---------- Ricerca e turni ---------- */

const CAMPI_TURNO = ['turno_tas', 'telefono_pca', 'canale_uhf', 'canale_vhf', 'turno_servizio', 'funzionario', 'capo_turno', 'operatori_tas2', 'op_gestionale', 'op_global'];

/** Operatori TAS 2 e postazioni, obbligatori quando si apre una ricerca e a ogni cambio turno. */
async function operatori(f: FormData): Promise<{ errore: string } | { nomi: string; gestionale: string; global: string }> {
  const nomi = nomiTurno(testo(f, 'operatori_tas2')), gestionale = testo(f, 'op_gestionale') ?? '', global = testo(f, 'op_global') ?? '';
  if (!nomi.length) return { errore: 'Scegli almeno un operatore TAS 2.' };
  const noti = new Set((await leggi<{ nome: string }>('SELECT nome FROM operatori_tas')).map(o => o.nome));
  const ignoto = nomi.find(n => !noti.has(n));
  if (ignoto) return { errore: `${ignoto} non è nell'elenco degli operatori TAS 2.` };
  if (!nomi.includes(gestionale)) return { errore: 'Indica quale operatore TAS 2 usa il gestionale.' };
  if (!nomi.includes(global)) return { errore: 'Indica quale operatore TAS 2 usa Global Mapper.' };
  return { nomi: nomi.join(', '), gestionale, global };
}

/** Una delle due postazioni che scrivono, oppure la sola consultazione. Il passaggio da un PC a un altro resta nel registro. */
export async function prendiPosto(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), scelta = testo(f, 'posto'), r = await ricerca(rid);
  if (r?.stato !== 'aperta') return { errore: CHIUSA };
  const t = (await turni(rid)).at(-1)!;
  if (t.id !== numero(f, 'turno_id')) return { errore: 'Intanto è iniziato un nuovo turno: ricarica la pagina.' };
  const presi = await occupati(t.id), prima = presi.find(x => x.pc === u.pc);
  if (scelta === 'consulta') {
    if (prima) await scrivi([{ sql: 'DELETE FROM postazioni WHERE turno_id = ? AND pc = ?', args: [t.id, u.pc] }, traccia({ ...u, firma: firmato(u, t[prima.posto], prima.posto) }, 'postazione lasciata', rid, { posto: prima.posto, turno: t.id })]);
    await segnaConsulta(t.id, true);
    return aggiorna();
  }
  if (u.telefono) return { errore: 'Dal telefono si può solo consultare.' };
  const posto = POSTAZIONI.find(([k]) => k === scelta)?.[0];
  if (!posto) return { errore: 'Scegli una postazione.' };
  const nomi = nomiTurno(t.operatori_tas2), nome = t[posto] ?? testo(f, 'nome');
  if (!nome || (!nomi.includes(nome) && !(await leggi('SELECT 1 FROM operatori_tas WHERE nome = ?', [nome])).length)) return { errore: 'Scegli l\'operatore TAS 2 dall\'elenco.' };
  const altro = presi.find(x => x.posto === posto && x.pc !== u.pc);
  // La conferma vale per l'occupazione che si e' vista: se intanto e' cambiata si richiede.
  if (altro && testo(f, 'forza') !== altro.dal) return { errore: 'Intanto l\'ha presa un altro PC: guarda di nuovo e riprova.' };
  const pc = await riconosciPc();
  await scrivi([
    { sql: 'DELETE FROM postazioni WHERE turno_id = ? AND (pc = ? OR (posto = ? AND pc = ?))', args: [t.id, pc, posto, altro?.pc ?? ''] },
    { sql: 'INSERT OR IGNORE INTO postazioni (turno_id, posto, pc, dal) VALUES (?,?,?,?)', args: [t.id, posto, pc, adesso()] },
    { sql: `UPDATE turni SET operatori_tas2 = ?, ${posto} = ? WHERE id = ? AND ${posto} IS NULL`, args: [[...new Set([...nomi, nome])].join(', '), nome, t.id] }
  ]);
  if ((await occupati(t.id)).find(x => x.posto === posto)?.pc !== pc) return { errore: 'Intanto l\'ha presa un altro PC: guarda di nuovo e riprova.' };
  await scrivi([traccia({ ...u, firma: firmato(u, nome, posto) }, altro ? 'postazione presa a un altro PC' : 'postazione presa', rid, { posto, turno: t.id, ...(altro && { occupata_dal: altro.dal }) })]);
  await segnaConsulta(t.id, false);
  aggiorna();
}

export async function creaRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const comune = testo(f, 'comune'), inizio = quando(f, 'inizio');
  if (!comune || !comuni.includes(comune)) return { errore: 'Scegli il comune dall\'elenco.' };
  if (!inizio) return { errore: 'Indica data e ora di inizio del turno.' };
  if (!TURNI_TAS.includes(testo(f, 'turno_tas') ?? '')) return { errore: 'Scegli il turno TAS: A, B, C o D.' };
  const op = await operatori(f);
  if ('errore' in op) return { errore: op.errore };
  // Va sempre detto se e' una prova: un intervento vero puo' capitare in ogni momento.
  const scelta = f.get('tipo');
  if (scelta !== 'prova' && scelta !== 'vera') return { errore: 'Indica se è una ricerca vera o una simulazione.' };
  const io = scelta === 'vera' && !u.telefono && u.ruolo !== 'admin' ? { ...u, firma: firmato(u, op.gestionale, 'op_gestionale') } : u;
  const prima: { sql: string; args: (string | number | null)[] }[] = [];
  let prova: number | null = 0;
  if (scelta === 'prova') {
    let s = await simulazione();
    if (s?.ricerca_id) {
      if ((await ricerca(s.ricerca_id))?.stato === 'aperta') return { errore: 'C\'è già una ricerca simulata aperta: continua quella.' };
      // La prova precedente e' chiusa: lascia il posto alla nuova.
      prima.push(...cancella(s.id));
      s = undefined;
    }
    prova = s?.id ?? null;
    const nuova = '(SELECT MAX(id) FROM simulazioni)';
    if (!s) prima.push({ sql: 'INSERT INTO simulazioni (creata_il) VALUES (?)', args: [adesso()] });
    // Se l'admin ha gia' fatto partire gli arrivi si usano quelli, altrimenti 20 in 5 minuti.
    if (!s || (!s.arrivati && !s.in_arrivo)) prima.push(...arrivi(prova, nuova, 20, 5));
  }
  const r = await scrivi([
    ...prima,
    { sql: 'INSERT INTO ricerche (comune, provincia, localita, prova) VALUES (?,?,?,COALESCE(?, (SELECT MAX(id) FROM simulazioni)))', args: [comune, comune.match(/\((\w\w)\)$/)?.[1] ?? null, maiuscolo(testo(f, 'localita')), prova] },
    { sql: 'INSERT INTO turni (ricerca_id, inizio, turno_tas, operatori_tas2, op_gestionale, op_global) VALUES (last_insert_rowid(), ?, ?, ?, ?, ?)', args: [inizio, testo(f, 'turno_tas'), op.nomi, op.gestionale, op.global] },
    evento(io, 'nuova', 'apertura', inizio, 'UCL', `Apertura della ricerca, ${maiuscolo(testo(f, 'localita')) ? `${maiuscolo(testo(f, 'localita'))}, ` : ''}${comune}. Turno TAS ${testo(f, 'turno_tas')}.`),
    traccia(io, 'ricerca creata', comune)
  ]);
  // Chi apre la ricerca sta al gestionale: su questo PC non serve chiederlo. L'admin non occupa postazioni.
  if (scelta === 'vera' && !u.telefono && u.ruolo !== 'admin') await scrivi([{ sql: "INSERT INTO postazioni (turno_id, posto, pc, dal) VALUES (?, 'op_gestionale', ?, ?)", args: [Number(r[prima.length + 1].lastInsertRowid), await riconosciPc(), adesso()] }]);
  if (scelta === 'prova') await faiArrivare();
  aggiorna();
  redirect(`/ricerca/${Number(r[prima.length].lastInsertRowid)}`);
}

async function relazione(f: FormData, id: number): Promise<{ errore: string } | { rel: string | null; anno: number | null }> {
  const rel = testo(f, 'numero_relazione'), anno = numero(f, 'anno_relazione') || null;
  if (rel && !anno) return { errore: 'Indica anche l\'anno della relazione.' };
  if (rel) {
    const [doppia] = await leggi<{ comune: string }>('SELECT comune FROM ricerche WHERE numero_relazione = ? AND anno_relazione = ? AND id <> ? AND (prova = 0) = (SELECT prova = 0 FROM ricerche WHERE id = ?)', [rel, anno, id, id]);
    if (doppia) return { errore: `La relazione ${rel}/${anno} è già assegnata alla ricerca di ${doppia.comune}.` };
  }
  return { rel, anno: rel ? anno : null };
}

export async function salvaRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id');
  const no = await fermo(u, id);
  if (no) return { errore: no };
  const x = await relazione(f, id);
  if ('errore' in x) return { errore: x.errore };
  const { rel, anno } = x;
  await scrivi([
    { sql: 'UPDATE ricerche SET localita = ?, numero_relazione = ?, anno_relazione = ? WHERE id = ?', args: [maiuscolo(testo(f, 'localita')), rel, rel ? anno : null, id] },
    traccia(u, 'ricerca modificata', id, { rel, anno })
  ]);
  aggiorna();
}

/** UPN e PUA: ne serve almeno uno. Ogni punto finisce anche nel cronologico. */
export async function salvaRiferimenti(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id');
  const no = await fermo(u, id);
  if (no) return { errore: no };
  const punti = RIFERIMENTI.map(([k, sigla, nome]) => ({ k, sigla, nome, scritto: testo(f, k) }));
  const errato = punti.find(p => p.scritto && !leggiCoordinate(p.scritto));
  if (errato) return { errore: `${errato.sigla}: coordinate incomplete o non riconosciute.` };
  if (!punti.some(p => p.scritto)) return { errore: 'Inserisci almeno un punto.' };
  await scrivi([
    { sql: 'UPDATE ricerche SET upn = ?, pua = ?, ucl = ? WHERE id = ?', args: [...punti.map(p => salvabile(p.scritto)), id] },
    ...punti.map(p => p.scritto ? evento(u, id, p.k, adesso(), 'UCL', p.k === 'ucl' ? 'Posizione dell\'Unità di Comando Locale.' : `${p.nome} (${p.sigla}) della persona cercata.`, salvabile(p.scritto), true) : annullaAutomatico(id, p.k)),
    traccia(u, 'punti UPN/PUA/UCL salvati', id)
  ]);
  aggiorna();
}

/** Dati del turno nell'ordine di CAMPI_TURNO, controllati e in maiuscolo. */
function datiTurno(f: FormData): { errore: string } | { valori: (string | null)[] } {
  const servizio = f.getAll('turno_servizio').map(String), vhf = testo(f, 'canale_vhf');
  if (servizio.some(x => !TURNI_TAS.includes(x))) return { errore: 'Turno di servizio non valido.' };
  if (vhf && !(/^\d{1,3}$/.test(vhf) && Number(vhf) >= 1 && Number(vhf) <= CANALI_VHF)) return { errore: `Il canale VHF va da 1 a ${CANALI_VHF}.` };
  const pca = testo(f, 'telefono_pca')?.replace(/[\s.\-\/]/g, '') || null;
  if (pca && !/^\+?\d{3,15}$/.test(pca)) return { errore: 'Il telefono PCA deve contenere solo il numero.' };
  const valori = CAMPI_TURNO.map(c => (c === 'turno_servizio' ? servizio.join(', ') || null : c === 'telefono_pca' ? pca : maiuscolo(testo(f, c))));
  return { valori };
}

export async function salvaTurno(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id'), rid = numero(f, 'ricerca_id');
  const no = await fermo(u, rid, true);
  if (no) return { errore: no };
  if (u.ruolo !== 'admin' && !nomiTurno(testo(f, 'operatori_tas2')).length && id === (await turni(rid)).at(-1)?.id) return { errore: 'Indica almeno un operatore TAS 2.' };
  const inizio = quando(f, 'inizio'), fine = quando(f, 'fine');
  if (!inizio) return { errore: 'Indica data e ora di inizio.' };
  if (!TURNI_TAS.includes(testo(f, 'turno_tas') ?? '')) return { errore: 'Scegli il turno TAS: A, B, C o D.' };
  if (fine && fine <= inizio) return { errore: 'La fine del turno deve essere dopo l\'inizio.' };
  const dati = datiTurno(f);
  if ('errore' in dati) return { errore: dati.errore };
  const valori = dati.valori;
  await scrivi([
    { sql: `UPDATE turni SET inizio = ?, fine = ?, ${CAMPI_TURNO.map(c => `${c} = ?`).join(', ')} WHERE id = ? AND ricerca_id = ?`, args: [inizio, fine, ...valori, id, rid] },
    traccia(u, 'turno modificato', id)
  ]);
  aggiorna();
}

export async function cambiaTurno(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), inizio = quando(f, 'inizio');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const ultimo = (await turni(rid)).at(-1);
  if (!inizio || (ultimo && inizio <= ultimo.inizio)) return { errore: 'Il nuovo turno deve iniziare dopo quello attuale.' };
  if (!TURNI_TAS.includes(testo(f, 'turno_tas') ?? '')) return { errore: 'Scegli il turno TAS: A, B, C o D.' };
  const dati = datiTurno(f);
  if ('errore' in dati) return { errore: dati.errore };
  const [, pca, uhf, vhf, servizio, funzionario, capo] = dati.valori;
  if (!pca) return { errore: 'Indica il telefono PCA.' };
  if (!uhf && !vhf) return { errore: 'Indica il canale radio, UHF o VHF.' };
  if (!servizio) return { errore: 'Scegli il turno di servizio.' };
  if (!funzionario) return { errore: 'Indica il funzionario di servizio.' };
  if (!capo) return { errore: 'Indica il capo turno.' };
  const op = await operatori(f);
  if ('errore' in op) return { errore: op.errore };
  const istr = [];
  for (const p of await presenti(rid)) {
    const scelta = f.get(`esito_${p.id}`);
    if (scelta === 'partito') {
      const ora = quando(f, `ora_${p.id}`);
      if (!ora || (p.arrivo && ora < p.arrivo)) return { errore: `Controlla l'ora di partenza di ${p.nominativo}.` };
      const s = await inSquadra(p.id);
      if (s) return { errore: fuoriCon(p.nominativo, s) };
      istr.push({ sql: 'UPDATE presenze SET partenza = ? WHERE id = ? AND partenza IS NULL', args: [ora, p.id] });
    } else if (scelta === 'verificare') {
      istr.push({ sql: 'UPDATE presenze SET da_controllare = 1, motivi = ? WHERE id = ?', args: [[p.motivi, 'verificare se è ancora presente'].filter(Boolean).join('; '), p.id] });
    } else if (scelta !== 'resta') {
      return { errore: `Manca la scelta per ${p.nominativo}: potrebbe essersi registrato ora. Ricontrolla l'elenco.` };
    }
  }
  if (ultimo && (!ultimo.fine || ultimo.fine > inizio)) istr.push({ sql: 'UPDATE turni SET fine = ? WHERE id = ?', args: [inizio, ultimo.id] });
  await scrivi([...istr,
    { sql: 'INSERT INTO turni (ricerca_id, inizio, turno_tas, telefono_pca, canale_uhf, canale_vhf, turno_servizio, funzionario, capo_turno, operatori_tas2, op_gestionale, op_global) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', args: [rid, inizio, testo(f, 'turno_tas'), pca, uhf, vhf, servizio, funzionario, capo, op.nomi, op.gestionale, op.global] },
    evento(u, rid, `turno:${randomUUID()}`, inizio, 'UCL', `Cambio turno: inizia il turno TAS ${testo(f, 'turno_tas')}.`),
    traccia(u, 'nuovo turno', rid, { inizio, ...op })
  ]);
  aggiorna();
  redirect(`/ricerca/${rid}`);
}

export async function chiudiRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id'), no = await fermo(u, id);
  if (no) return { errore: no };
  const r = (await ricerca(id))!;
  const x = await relazione(f, id);
  if ('errore' in x) return { errore: x.errore };
  if (!r.upn && !r.pua) return { errore: 'Per chiudere serve almeno un punto tra UPN e PUA: inseriscilo in Gestione ricerca.' };
  if (!x.rel) return { errore: 'Per chiudere serve il numero di relazione.' };
  const motivo = testo(f, 'motivo'), note = maiuscolo(String(f.get('note_chiusura') ?? '').trim() || null);
  if (!MOTIVI.some(([k]) => k === motivo)) return { errore: 'Indica perché si chiude la ricerca.' };
  if ((motivo === 'sospensione' || motivo === 'altro') && !note) return { errore: 'Spiega il motivo nelle note.' };
  let trovata: (string | number | null)[] = [null, null, null, null, null], nomeSq: string | null = null;
  if (motivo === 'ritrovamento') {
    const codice = testo(f, 'codice'), il = quando(f, 'ritrovata_il'), dove = testo(f, 'ritrovata_dove'), sq = numero(f, 'ritrovata_squadra') || null, altri = maiuscolo(testo(f, 'ritrovata_altri'));
    if (!CODICI.some(([k]) => k === codice)) return { errore: 'Indica il codice delle condizioni della persona.' };
    if (!il) return { errore: 'Indica data e ora del ritrovamento.' };
    if (il > adesso()) return { errore: 'L\'ora del ritrovamento è nel futuro.' };
    if (dove && !leggiCoordinate(dove)) return { errore: `Coordinate non riconosciute: scrivile ${ESEMPI}.` };
    if (!sq && !altri) return { errore: 'Indica chi ha ritrovato la persona.' };
    const s = sq ? await squadra(sq, id) : undefined;
    if (sq && !s?.uscita) return { errore: 'La squadra scelta non risulta uscita in questa ricerca.' };
    if (s) nomeSq = `${nomeSquadra(s)}${s.missione ? `, mission ${s.missione}` : ''}`;
    trovata = [Number(codice), il, salvabile(dove), sq, sq ? null : altri];
  }
  const ora = adesso(), [codice, il, dove, , altri] = trovata;
  await scrivi([
    { sql: 'UPDATE turni SET fine = ? WHERE ricerca_id = ? AND fine IS NULL', args: [ora, id] },
    { sql: 'DELETE FROM postazioni WHERE turno_id IN (SELECT id FROM turni WHERE ricerca_id = ?)', args: [id] },
    { sql: 'INSERT INTO chiusure (ricerca_id, chiusa_il, chiusa_da, motivo, codice, ritrovata_il, ritrovata_dove, squadra, ritrovata_altri, note_chiusura) VALUES (?,?,?,?,?,?,?,?,?,?)', args: [id, ora, u.firma, motivo, codice, il, dove, nomeSq, altri, note] },
    { sql: `UPDATE ricerche SET stato = 'chiusa', chiusa_il = ?, numero_relazione = ?, anno_relazione = ?, motivo = ?, note_chiusura = ?,
        codice = ?, ritrovata_il = ?, ritrovata_dove = ?, ritrovata_squadra = ?, ritrovata_altri = ? WHERE id = ?`, args: [ora, x.rel, x.anno, motivo, note, ...trovata, id] },
    motivo === 'ritrovamento'
      ? evento(u, id, 'ritrovamento', String(il), nomeSq?.split(',')[0] ?? String(altri), `Ritrovamento della persona, ${nomeCodice(Number(codice))}.`, dove as string | null, true)
      : annullaAutomatico(id, 'ritrovamento'),
    evento(u, id, `chiusura:${randomUUID()}`, ora, 'UCL', `Chiusura della ricerca: ${nomeMotivo(motivo).toLowerCase()}. Relazione ${x.rel}/${x.anno}.`),
    traccia(u, 'ricerca chiusa', id)
  ]);
  await scollegaNonPresenti();
  aggiorna();
  redirect(r.prova && u.ruolo !== 'admin' ? '/' : `/ricerca/${id}/telegram`);
}
export async function riapriRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const id = numero(f, 'id');
  const [r] = await leggi<{ chiusa_il: string | null }>("SELECT chiusa_il FROM ricerche WHERE id = ? AND stato = 'chiusa'", [id]);
  if (!r) return { errore: 'Questa ricerca non è chiusa.' };
  if (u.ruolo !== 'admin' && !riapribile(r.chiusa_il)) return { errore: `Sono passate più di ${ORE_RIAPERTURA} ore: può riaprirla solo un admin.` };
  const scelto = testo(f, 'motivo') ?? '', motivo = scelto === 'Altro' ? maiuscolo(testo(f, 'altro'))?.slice(0, 200) : RIAPERTURE.includes(scelto) ? scelto : null;
  if (!motivo) return { errore: 'Indica perché si riapre la ricerca.' };
  await scrivi([
    // Il turno torna in corso solo se a terminarlo era stata la chiusura, non l'operatore.
    { sql: 'UPDATE turni SET fine = NULL WHERE ricerca_id = ? AND fine = ? AND id = (SELECT id FROM turni WHERE ricerca_id = ? ORDER BY inizio DESC, id DESC LIMIT 1)', args: [id, r.chiusa_il, id] },
    { sql: 'UPDATE chiusure SET riaperta_il = ?, riaperta_da = ?, motivo_riapertura = ? WHERE id = (SELECT MAX(id) FROM chiusure WHERE ricerca_id = ?) AND riaperta_il IS NULL', args: [adesso(), u.firma, motivo, id] },
    { sql: "UPDATE ricerche SET stato = 'aperta', chiusa_il = NULL WHERE id = ?", args: [id] },
    evento(u, id, `riapertura:${randomUUID()}`, adesso(), 'UCL', `Riapertura della ricerca: ${motivo.toLowerCase()}.`),
    traccia(u, 'ricerca riaperta', id, { motivo })
  ]);
  aggiorna();
  redirect(`/ricerca/${id}`);
}

/** Tutto cio' che dipende da una o piu' ricerche, nell'ordine richiesto dai collegamenti. */
const svuota = (quali: string, id: number) => [
  { sql: `UPDATE ricerche SET ritrovata_squadra = NULL WHERE id ${quali}`, args: [id] },
  { sql: `DELETE FROM squadra_componenti WHERE squadra_id IN (SELECT id FROM squadre WHERE ricerca_id ${quali})`, args: [id] },
  { sql: `DELETE FROM postazioni WHERE turno_id IN (SELECT id FROM turni WHERE ricerca_id ${quali})`, args: [id] },
  ...['tracce', 'segnalazioni', 'telegram_invii', 'chiusure', 'cronologico', 'squadre', 'missioni', 'turni', 'global_mappa'].map(t => ({ sql: `DELETE FROM ${t} WHERE ricerca_id ${quali}`, args: [id] }))
];

export async function eliminaRicerca(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id'), r = await ricerca(id);
  if (!r) return { errore: 'Ricerca non trovata.' };
  const [{ n }] = await leggi<{ n: number }>('SELECT COUNT(*) n FROM presenze WHERE ricerca_id = ? AND scartata = 0', [id]), persone = f.get('persone');
  if (n > 0 && persone !== 'attesa' && persone !== 'elimina') return { errore: 'Scegli che cosa fare dei soccorritori registrati.' };
  await scrivi([
    ...svuota('= ?', id),
    { sql: persone === 'attesa' ? 'UPDATE presenze SET ricerca_id = NULL WHERE ricerca_id = ?' : 'DELETE FROM presenze WHERE ricerca_id = ?', args: [id] },
    { sql: 'DELETE FROM ricerche WHERE id = ?', args: [id] },
    // Senza la sua ricerca la simulazione resterebbe aperta e vuota: se ne va anche lei, con i dati inventati.
    ...(r.prova ? ['presenze WHERE simulazione_id', 'arrivi_prova WHERE simulazione_id', 'simulazioni WHERE id'].map(t => ({ sql: `DELETE FROM ${t} = ?`, args: [r.prova] })) : []),
    ...(persone === 'elimina' ? [svuotaRisposte(adesso(-ORE_RECENTI * 60))] : []),
    traccia(u, 'ricerca eliminata', id, { comune: r.comune, localita: r.localita, relazione: r.numero_relazione, anno: r.anno_relazione, inizio: r.inizio, soccorritori: n, persone })
  ]);
  await scollegaNonPresenti();
  aggiorna();
}

/** Toglie i dati personali ma lascia l'identificativo: senza, lo script riporterebbe qui le righe ancora nel foglio. */
const svuotaRisposte = (limite: string) => ({ sql: `UPDATE risposte_modulo SET nominativo = NULL, originale = '{}', motivi = NULL, stato = 'risolta' WHERE ${ORFANE} AND COALESCE(registrata_il, '') < ?`, args: [limite] });

export async function pulisciRegistrazioni(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  if ((await leggi("SELECT 1 FROM ricerche WHERE stato = 'aperta' AND prova = 0")).length) return { errore: 'C\'è una ricerca aperta: chiudila prima di pulire.' };
  // Chi si registra dopo che la pagina e' stata mostrata non viene mai cancellato.
  const visto = quando(f, 'visto');
  if (!visto) return { errore: 'Ricarica la pagina e riprova.' };
  const limite = f.get('recenti') === 'si' && visto <= adesso() ? visto : adesso(-ORE_RECENTI * 60);
  const [{ n }] = await leggi<{ n: number }>(`SELECT COUNT(*) n FROM presenze WHERE ${SENZA_RICERCA} AND ${REGISTRATA} < ?`, [limite]);
  await scrivi([
    { sql: `DELETE FROM presenze WHERE ${SENZA_RICERCA} AND ${REGISTRATA} < ? AND id NOT IN (SELECT presenza_id FROM squadra_componenti)`, args: [limite] },
    svuotaRisposte(limite), traccia(u, 'registrazioni pulite', n)
  ]);
  aggiorna();
}

/* ---------- Soccorritori ---------- */

export async function assegna(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), ids = f.getAll('presenza').map(String);
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const r = (await ricerca(rid))!;
  if (!ids.length) return { errore: 'Seleziona almeno un nominativo.' };
  const scarta = f.get('cosa') === 'scarta';
  await scrivi([
    ...ids.map(id => ({
      sql: `UPDATE presenze SET ${scarta ? 'scartata = 1' : 'ricerca_id = ?'} WHERE id = ? AND ricerca_id IS NULL AND simulazione_id IS ?`,
      args: [...(scarta ? [] : [rid]), id, r.prova || null]
    })),
    traccia(u, scarta ? 'registrazioni scartate' : 'registrazioni assegnate', rid, ids)
  ]);
  aggiorna();
}

export async function salvaPresenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = testo(f, 'id');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const nominativo = testo(f, 'nominativo')?.toUpperCase();
  const cellulare = telefono(testo(f, 'cellulare'));
  const arrivo = quando(f, 'arrivo'), partenza = quando(f, 'partenza');
  if (!nominativo) return { errore: 'Manca il nominativo.' };
  if (cellulare === undefined) return { errore: 'Il cellulare non è valido. Se non lo conosci, lascia vuoto.' };
  if (!arrivo) return { errore: 'Indica l\'ora di arrivo.' };
  if (partenza && partenza < arrivo) return { errore: 'La partenza è prima dell\'arrivo.' };
  const s = id && partenza ? await inSquadra(id) : null;
  if (s) return { errore: fuoriCon(nominativo, s) };
  const valori = [nominativo, testo(f, 'grado')?.toUpperCase() ?? null, testo(f, 'ente'), testo(f, 'specializzazione'), maiuscolo(testo(f, 'provenienza')), cellulare, arrivo, partenza];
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
      { sql: "INSERT INTO presenze (nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, partenza, id, ricerca_id, origine, simulazione_id) VALUES (?,?,?,?,?,?,?,?,?,?,'manuale', (SELECT NULLIF(prova, 0) FROM ricerche WHERE id = ?))", args: [...valori, nuovo, rid, rid] },
      traccia(u, 'soccorritore inserito', nuovo)
    ]);
  }
  aggiorna();
}

/** Uscita rapida dall'UCL, con l'ora di adesso. */
export async function faiUscire(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = testo(f, 'id'), ora = adesso();
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const [p] = await leggi<{ nominativo: string; arrivo: string | null }>('SELECT nominativo, arrivo FROM presenze WHERE id = ? AND ricerca_id = ? AND partenza IS NULL', [id, rid]);
  if (!p) return { errore: 'Risulta già uscito.' };
  const s = await inSquadra(id!);
  if (s) return { errore: fuoriCon(p.nominativo, s) };
  if (p.arrivo && ora < p.arrivo) return { errore: 'L\'ora di arrivo è successiva ad adesso: correggila da Modifica.' };
  await scrivi([{ sql: 'UPDATE presenze SET partenza = ? WHERE id = ? AND ricerca_id = ? AND partenza IS NULL', args: [ora, id, rid] }, traccia(u, 'uscita rapida', id!, { ora })]);
  aggiorna();
}

/** Segna partite piu' persone alla stessa ora: o tutte o nessuna. Chi nel frattempo e' gia' partito conserva la sua ora. */
export async function segnaPartiti(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), ora = quando(f, 'ora'), scelti = new Set(f.getAll('id').map(String));
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  if (!scelti.size) return { errore: 'Scegli almeno una persona.' };
  if (!ora) return { errore: 'Indica l\'ora di partenza.' };
  if (ora > adesso()) return { errore: 'L\'ora di partenza è nel futuro.' };
  const chi = (await presenti(rid)).filter(p => scelti.has(p.id));
  if (!chi.length) return { errore: 'Risultano già partiti.' };
  const prima = chi.filter(p => p.arrivo && ora < p.arrivo);
  if (prima.length) return { errore: `Non salvato: a quell'ora non erano ancora arrivati ${prima.map(p => `${p.nominativo} (arrivo ${dataOra(p.arrivo)})`).join(', ')}. Cambia l'ora o togli la spunta.` };
  for (const p of chi) {
    const s = await inSquadra(p.id);
    if (s) return { errore: fuoriCon(p.nominativo, s) };
  }
  await scrivi(chi.flatMap(p => [
    { sql: 'UPDATE presenze SET partenza = ? WHERE id = ? AND ricerca_id = ? AND partenza IS NULL', args: [ora, p.id, rid] },
    traccia(u, 'partenza di gruppo', p.id, { ora })
  ]));
  aggiorna();
}

/**
 * Con una sola ricerca aperta del suo genere chi e' in attesa rientra da solo (assegnaAttesa): allora si scarta.
 * Con piu' ricerche torna in attesa, per poterlo assegnare a un'altra.
 * Lo scartato ha sempre una partenza, altrimenti lo script del modulo lo conterebbe ancora tra i presenti.
 */
export async function togliPresenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = testo(f, 'id');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const s = id && await inSquadra(id, false);
  if (s) return { errore: `Fa parte della squadra ${s}: toglilo prima dalla squadra.` };
  await scrivi([{
    sql: `UPDATE presenze SET ricerca_id = NULL, scartata = u.sola, partenza = CASE WHEN u.sola THEN COALESCE(partenza, arrivo) ELSE partenza END
      FROM (SELECT COUNT(*) = 1 sola FROM ricerche WHERE stato = 'aperta' AND (prova = 0) = (SELECT prova = 0 FROM ricerche WHERE id = ?2)) u
      WHERE presenze.id = ?1 AND ricerca_id = ?2`,
    args: [id, rid]
  }, traccia(u, 'soccorritore tolto dalla ricerca', id ?? '')]);
  aggiorna();
}

export async function risolviPartenza(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), risposta = testo(f, 'risposta'), presenza = testo(f, 'presenza'), ora = quando(f, 'ora');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const chiudi = { sql: "UPDATE risposte_modulo SET stato = 'risolta' WHERE id = ?", args: [risposta] };
  if (f.get('cosa') === 'ignora') {
    await scrivi([chiudi, traccia(u, 'partenza ignorata', risposta ?? '')]);
  } else {
    if (!presenza) return { errore: 'Scegli a chi si riferisce la partenza.' };
    const [p] = await leggi<{ arrivo: string | null }>('SELECT arrivo FROM presenze WHERE id = ? AND ricerca_id = ? AND partenza IS NULL', [presenza, rid]);
    if (!p) return { errore: 'Questa persona risulta già partita.' };
    const s = await inSquadra(presenza);
    if (s) return { errore: fuoriCon('Questa persona', s) };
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
  const ruolo = String(f.get('ruolo'));
  if (!['operatore', 'admin', 'visualizzatore'].includes(ruolo)) return { errore: 'Scegli il ruolo.' };
  if (!nome) return { errore: 'Manca il nome utente.' };
  if (password.length < 8) return { errore: 'La password deve avere almeno 8 caratteri.' };
  if ((await leggi('SELECT 1 FROM utenti WHERE nome = ?', [nome])).length) return { errore: 'Esiste già un utente con questo nome.' };
  await scrivi([{ sql: 'INSERT INTO utenti (nome, hash, ruolo, sola_lettura) VALUES (?,?,?,?)', args: [nome, creaHash(password), ruolo === 'admin' ? 'admin' : 'operatore', ruolo === 'visualizzatore' ? 1 : 0] }, traccia(u, 'utente creato', nome, { ruolo })]);
  aggiorna();
}
export async function eliminaUtente(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id'), [x] = await leggi<{ nome: string }>('SELECT nome FROM utenti WHERE id = ?', [id]);
  if (!x) return { errore: 'Utente non trovato.' };
  if (x.nome === 'admin') return { errore: 'L\'utente admin non si può eliminare.' };
  if (id === u.id) return { errore: 'Non puoi eliminare il tuo stesso accesso.' };
  await scrivi([{ sql: "DELETE FROM utenti WHERE id = ? AND nome <> 'admin'", args: [id] }, traccia(u, 'utente eliminato', x.nome)]);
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
    if ((await leggi("SELECT 1 FROM utenti WHERE id = ? AND nome = 'admin'", [id])).length) return { errore: 'L\'utente admin non si può disattivare.' };
    await scrivi([{ sql: 'UPDATE utenti SET attivo = 1 - attivo WHERE id = ?', args: [id] }, traccia(u, 'utente attivato/disattivato', id)]);
  }
  aggiorna();
}

/* ---------- Operatori TAS 2 (solo admin) ---------- */

/** Aggiunge nomi nuovi e corregge quelli gia' presenti (hanno un id). I doppioni si riconoscono anche a parole invertite. */
export async function salvaOperatori(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const quanti = numero(f, 'quanti');
  if (quanti < 1 || quanti > 300) return { errore: 'Da 1 a 300 nominativi per volta.' };
  // La virgola separa i nomi nel turno, quindi non puo' stare in un nome.
  const voci = Array.from({ length: quanti }, (_, i) => ({ id: numero(f, `id${i}`), nome: testo(f, `v${i}`)?.replace(/,/g, ' ').replace(/\s+/g, ' ').toUpperCase() ?? '' }));
  const errata = voci.find(v => v.nome.split(' ').length < 2 || v.nome.length > 80);
  if (errata) return { errore: `Controlla "${errata.nome}": servono cognome e nome.` };
  const presenti = await leggi<{ id: number; nome: string }>('SELECT id, nome FROM operatori_tas'), viste = new Map(presenti.map(o => [chiaveNome(o.nome), o.id]));
  const doppi: { sql: string; args: (string | number)[] }[] = [], istr: typeof doppi = [];
  for (const v of voci) {
    const gia = viste.get(chiaveNome(v.nome));
    if (v.id && (!gia || gia === v.id)) istr.push({ sql: 'UPDATE operatori_tas SET nome = ? WHERE id = ?', args: [v.nome, v.id] });
    else if (v.id) doppi.push({ sql: 'DELETE FROM operatori_tas WHERE id = ?', args: [v.id] });
    else if (!gia) { istr.push({ sql: 'INSERT OR IGNORE INTO operatori_tas (nome) VALUES (?)', args: [v.nome] }); viste.set(chiaveNome(v.nome), -1); }
  }
  // Prima si tolgono i doppioni, altrimenti il nome corretto risulterebbe gia' occupato.
  await scrivi([...doppi, ...istr, traccia(u, 'operatori TAS 2 aggiornati', istr.length, voci.map(v => v.nome))]);
  aggiorna();
}
/** Aggiunta veloce di un solo nome, da dove si sceglie l'operatore. Se c'e' gia' restituisce quello. */
export async function aggiungiOperatore(cognome: string, nome: string): Promise<{ errore: string } | { nome: string }> {
  const u = await richiediUtente(true);
  const pulito = (s: string) => String(s).replace(/[,\s]+/g, ' ').trim().toUpperCase(), intero = `${pulito(cognome)} ${pulito(nome)}`;
  if (!pulito(cognome) || !pulito(nome) || intero.length > 80) return { errore: 'Servono cognome e nome.' };
  const gia = (await leggi<{ nome: string }>('SELECT nome FROM operatori_tas')).find(o => chiaveNome(o.nome) === chiaveNome(intero));
  if (!gia) await scrivi([{ sql: 'INSERT OR IGNORE INTO operatori_tas (nome) VALUES (?)', args: [intero] }, traccia(u, 'operatori TAS 2 aggiornati', 1, [intero])]);
  aggiorna();
  return { nome: gia?.nome ?? intero };
}
export async function togliOperatore(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id'), [o] = await leggi<{ nome: string }>('SELECT nome FROM operatori_tas WHERE id = ?', [id]);
  if (!o) return { errore: 'Operatore non trovato.' };
  await scrivi([{ sql: 'DELETE FROM operatori_tas WHERE id = ?', args: [id] }, traccia(u, 'operatore TAS 2 tolto', o.nome)]);
  aggiorna();
}

/* ---------- Squadre ---------- */

/** Nome della squadra non rientrata di cui fa parte la persona, se c'e'. */
async function inSquadra(presenza: string, soloFuori = true) {
  const [s] = await leggi<{ tipo: string; numero: string | null }>(
    `SELECT s.tipo, s.numero FROM squadre s JOIN squadra_componenti c ON c.squadra_id = s.id
     WHERE c.presenza_id = ? ${soloFuori ? 'AND s.uscita IS NOT NULL AND s.rientro IS NULL' : ''} LIMIT 1`, [presenza]);
  return s && nomeSquadra(s);
}
const fuoriCon = (nome: string, s: string) => `${nome} risulta ancora fuori con la squadra ${s}: registra prima il rientro della squadra.`;

const SENZA_GPS = 'La squadra deve avere almeno un GPS, nostro o proprio: assegnalo da Modifica.';
const senzaSquadre = (rid: number) => ({ sql: 'DELETE FROM missioni WHERE ricerca_id = ? AND NOT EXISTS (SELECT 1 FROM squadre s WHERE s.missione_id = missioni.id)', args: [rid] });
const ultimoNumero = async (rid: number, tipo: string) => (await leggi<{ n: number }>('SELECT COALESCE(MAX(CAST(numero AS INTEGER)), 0) n FROM squadre WHERE ricerca_id = ? AND tipo = ?', [rid, tipo]))[0].n;
const ultima = async (rid: number, s: { tipo: string; numero: string | null }) => Number(s.numero) >= await ultimoNumero(rid, s.tipo);
const haGps = (s: { componenti: { gps: string | null }[] }) => s.componenti.some(c => c.gps);

export async function salvaSquadra(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), tid = numero(f, 'turno_id'), id = numero(f, 'id'), tipo = testo(f, 'tipo') ?? '', num = String(numero(f, 'numero'));
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  if (!/^[1-9]\d{0,3}$/.test(num)) return { errore: 'Il numero della squadra deve essere un numero intero, da 1 in su.' };
  if (!TIPI.includes(tipo)) return { errore: 'Scegli la sigla della squadra.' };
  if (!id && !(await turni(rid)).some(t => t.id === tid)) return { errore: 'Turno non trovato.' };
  // La mission la compone l'operatore: lettera e numero liberi, anche non consecutivi.
  const lettera = testo(f, 'mission_tipo'), cifre = (testo(f, 'mission_numero') ?? '').trim();
  if (!lettera) return { errore: 'La mission è obbligatoria: scegli Zona, Linea o Punto e scrivi il numero.' };
  if (lettera && !MISSIONI.some(([k]) => k === lettera)) return { errore: 'Scegli Zona, Linea o Punto.' };
  if (lettera && !/^[1-9]\d{0,3}$/.test(cifre)) return { errore: 'Scrivi il numero della mission (da 1 in su).' };
  if (!lettera && cifre) return { errore: 'Hai scritto il numero della mission: scegli anche Zona, Linea o Punto.' };
  const scelta = lettera ? lettera + cifre : '';
  if (lettera) {
    // Il numero e' unico qualunque sia la lettera: la stessa mission si puo' ridare, un'altra con quel numero no.
    const [altra] = await leggi<{ nome: string }>('SELECT m.tipo || m.numero nome FROM missioni m WHERE m.ricerca_id = ? AND m.numero = ? AND m.tipo <> ? AND EXISTS (SELECT 1 FROM squadre s WHERE s.missione_id = m.id AND s.id <> ?)', [rid, Number(cifre), lettera, id]);
    if (altra) return { errore: `Il numero ${cifre} è già usato da ${altra.nome}: scegline un altro.` };
  }
  const lista = JSON.parse(String(f.get('componenti') ?? '[]')) as { id: string; gps?: string; radio?: string }[];
  if (!lista.length || lista.length > MAX_COMPONENTI) return { errore: `Una squadra ha da 1 a ${MAX_COMPONENTI} componenti.` };
  const [gemella] = await leggi("SELECT 1 FROM squadre WHERE ricerca_id = ? AND tipo = ? AND numero = ? AND id <> ?", [rid, tipo, num, id]);
  if (gemella) return { errore: `Esiste già una squadra ${tipo} ${num} in questa ricerca: usa un altro numero.` };
  const vecchia = id ? await squadra(id, rid) : undefined;
  if (id && !vecchia) return { errore: 'Squadra non trovata.' };
  // I numeri di ogni sigla vanno in ordine, senza salti: SAF 2 nasce solo dopo SAF 1.
  if (!vecchia || vecchia.tipo !== tipo) {
    if (vecchia && (vecchia.uscita || !await ultima(rid, vecchia))) return { errore: `La sigla di ${nomeSquadra(vecchia)} non si può più cambiare: è già uscita o esistono ${vecchia.tipo} con numero successivo.` };
    const prossimo = await ultimoNumero(rid, tipo) + 1;
    if (Number(num) !== prossimo) return { errore: `La prossima squadra è ${tipo} ${prossimo}.` };
  } else if (num !== vecchia.numero) return { errore: 'Il numero di una squadra non si cambia.' };
  const gps = lista.map(x => pulisciGps(x.gps)), nostri = gps.filter((g): g is string => !!g && g !== PROPRIO);
  if (vecchia?.uscita && !gps.some(Boolean)) return { errore: SENZA_GPS };
  const ripetuto = nostri.find((g, i) => nostri.indexOf(g) !== i);
  if (ripetuto) return { errore: `Il GPS ${ripetuto} è assegnato due volte in questa squadra.` };
  if (nostri.length && !vecchia?.rientro) {
    const [g] = await leggi<{ gps: string; tipo: string; numero: string }>(
      `SELECT c.gps, s.tipo, s.numero FROM squadra_componenti c JOIN squadre s ON s.id = c.squadra_id
       WHERE s.ricerca_id = ? AND s.rientro IS NULL AND s.id <> ? AND c.gps IN (${nostri.map(() => '?').join(',')}) LIMIT 1`, [rid, id, ...nostri]);
    if (g) return { errore: `Il GPS ${g.gps} è già assegnato alla squadra ${nomeSquadra(g)}.` };
  }
  const segni = lista.map(() => '?').join(',');
  const persone = await leggi<{ id: string; nominativo: string; partenza: string | null }>(`SELECT id, nominativo, partenza FROM presenze WHERE ricerca_id = ? AND scartata = 0 AND id IN (${segni})`, [rid, ...lista.map(x => x.id)]);
  if (persone.length !== lista.length) return { errore: 'Un componente non fa più parte della ricerca.' };
  const gia = new Set(id ? (await squadra(id, rid))!.componenti.map(c => c.presenza_id) : []);
  const partito = persone.find(p => p.partenza && !gia.has(p.id));
  if (partito) return { errore: `${partito.nominativo} ha già lasciato l'UCL.` };
  const [occupato] = await leggi<{ nominativo: string; tipo: string; numero: string | null }>(
    `SELECT p.nominativo, s.tipo, s.numero FROM squadra_componenti c JOIN squadre s ON s.id = c.squadra_id JOIN presenze p ON p.id = c.presenza_id
     WHERE s.rientro IS NULL AND s.id <> ? AND c.presenza_id IN (${segni}) LIMIT 1`, [id, ...lista.map(x => x.id)]);
  // In una squadra gia' rientrata si puo' correggere chi c'era, anche se ora e' fuori con un'altra.
  if (occupato && !(id && (await squadra(id, rid))!.rientro)) return { errore: `${occupato.nominativo} è già nella squadra ${nomeSquadra(occupato)}.` };
  const pulito = (s?: string) => String(s ?? '').trim() || null;
  const rif = id ? { sql: '?', args: [id] } : { sql: '(SELECT MAX(id) FROM squadre WHERE ricerca_id = ?)', args: [rid] };
  const rifM = lettera ? { sql: '(SELECT id FROM missioni WHERE ricerca_id = ? AND tipo = ? AND numero = ?)', args: [rid, lettera, Number(cifre)] } : { sql: '?', args: [null] };
  await scrivi([
    ...(id ? [{ sql: 'UPDATE squadre SET missione_id = NULL WHERE id = ? AND ricerca_id = ?', args: [id, rid] }] : []),
    senzaSquadre(rid),
    ...(lettera ? [{ sql: 'INSERT OR IGNORE INTO missioni (ricerca_id, tipo, numero) VALUES (?, ?, ?)', args: [rid, lettera, Number(cifre)] }] : []),
    id ? { sql: `UPDATE squadre SET tipo = ?, numero = ?, missione_id = ${rifM.sql} WHERE id = ? AND ricerca_id = ?`, args: [tipo, num, ...rifM.args, id, rid] }
      : { sql: `INSERT INTO squadre (ricerca_id, turno_id, progressivo, tipo, numero, missione_id)
          SELECT ?, id, (SELECT COALESCE(MAX(progressivo), 0) + 1 FROM squadre WHERE ricerca_id = ?), ?, ?, ${rifM.sql} FROM turni WHERE id = ? AND ricerca_id = ?`, args: [rid, rid, tipo, num, ...rifM.args, tid, rid] },
    ...(id ? [{ sql: 'DELETE FROM squadra_componenti WHERE squadra_id = ?', args: [id] }] : []),
    ...lista.map((x, i) => ({ sql: `INSERT INTO squadra_componenti (squadra_id, presenza_id, posizione, gps, radio) VALUES (${rif.sql}, ?, ?, ?, ?)`, args: [...rif.args, x.id, i + 1, gps[i], maiuscolo(pulito(x.radio))] })),
    traccia(u, id ? 'squadra modificata' : 'squadra creata', id || rid, { tipo, num, mission: scelta, lista })
  ]);
  aggiorna();
}

export async function eliminaSquadra(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = numero(f, 'id');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const s = await squadra(id, rid);
  if (!s || s.uscita) return { errore: 'Si può eliminare solo una squadra mai uscita.' };
  if (!await ultima(rid, s)) return { errore: `Puoi eliminare solo l'ultima ${s.tipo} creata, per non lasciare buchi nella numerazione. Modifica invece i componenti di ${nomeSquadra(s)}.` };
  await scrivi([{ sql: 'DELETE FROM squadra_componenti WHERE squadra_id = ?', args: [id] }, { sql: 'DELETE FROM squadre WHERE id = ?', args: [id] }, senzaSquadre(rid), traccia(u, 'squadra eliminata', id, s)]);
  aggiorna();
}

function controllaOrari(o: Orari) {
  if (!o.uscita && TAPPE.some(([k]) => o[k])) return 'Manca l\'ora di uscita dal PCA.';
  const messi = TAPPE.filter(([k]) => o[k]);
  for (let i = 1; i < messi.length; i++) if (o[messi[i][0]]! < o[messi[i - 1][0]]!) return `${messi[i][1]} è prima di ${messi[i - 1][1]}.`;
}
const TESTI: Record<Tappa, (s: Squadra) => string> = {
  uscita: s => `Uscita dal PCA${s.missione ? ` per la mission ${s.missione}` : ''}. Team leader ${s.componenti[0]?.nominativo ?? 'non indicato'}, ${s.componenti.length} ${s.componenti.length === 1 ? 'componente' : 'componenti'}.`,
  inizio_battuta: s => `Inizio battuta${s.missione ? ` ${s.missione}` : ''}.`, termine_battuta: s => `Termine battuta${s.missione ? ` ${s.missione}` : ''}.`, rientro: () => 'Rientro al PCA.'
};
async function scriviOrari(u: Utente, rid: number, s: Squadra, o: Orari, altro?: { esito: string | null; note: string | null }): Promise<Esito> {
  const errore = controllaOrari(o);
  if (errore) return { errore };
  const id = s.id, cambiate = TAPPE.map(([k]) => k).filter(k => o[k] !== s[k]);
  await scrivi([
    ...cambiate.map(k => (o[k] ? evento(u, rid, `squadra:${id}:${k}`, o[k], nomeSquadra(s), TESTI[k](s)) : annullaAutomatico(rid, `squadra:${id}:${k}`))),
    { sql: `UPDATE squadre SET uscita = ?, inizio_battuta = ?, termine_battuta = ?, rientro = ?${altro ? ', esito = ?, note = ?' : ''} WHERE id = ?`, args: [...TAPPE.map(([k]) => o[k]), ...(altro ? [altro.esito, altro.note] : []), id] },
    traccia(u, 'orari squadra', id, o)]);
  aggiorna();
}
export async function segnaTappa(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = numero(f, 'id'), tappa = f.get('tappa');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const s = await squadra(id, rid);
  // Un doppio clic non deve segnare anche la tappa successiva.
  if (!s || prossima(s)?.[0] !== tappa) return { errore: 'Orario già registrato.' };
  if (tappa === 'uscita' && !haGps(s)) return { errore: SENZA_GPS };
  return scriviOrari(u, rid, s, { ...s, [tappa as Tappa]: adesso() });
}
export async function salvaOrari(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = numero(f, 'id');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  const s = await squadra(id, rid);
  if (!s) return { errore: 'Squadra non trovata.' };
  const o = Object.fromEntries(TAPPE.map(([k]) => [k, quando(f, k)])) as Orari;
  if (!s.uscita && o.uscita && !haGps(s)) return { errore: SENZA_GPS };
  if (s.rientro && !o.rientro) for (const c of s.componenti) {
    const altra = await leggi<{ tipo: string; numero: string | null }>('SELECT s.tipo, s.numero FROM squadre s JOIN squadra_componenti c ON c.squadra_id = s.id WHERE c.presenza_id = ? AND s.rientro IS NULL AND s.id <> ?', [c.presenza_id, id]);
    if (altra[0]) return { errore: `Non si può riaprire: ${c.nominativo} è ora nella squadra ${nomeSquadra(altra[0])}.` };
  }
  const esito = testo(f, 'esito');
  return scriviOrari(u, rid, s, o, { esito: esito === 'battuta' || esito === 'non battuta' ? esito : null, note: maiuscolo(testo(f, 'note')) });
}

/* ---------- Cronologico ---------- */

export async function salvaEvento(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const importante = f.get('importante') ? 1 : 0;
  const rid = numero(f, 'ricerca_id'), id = numero(f, 'id'), q = quando(f, 'quando'), chi = maiuscolo(testo(f, 'chi')), come = testo(f, 'come');
  const descrizione = maiuscolo(String(f.get('evento') ?? '').replace(/\r\n/g, '\n').trim());
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  if (!q) return { errore: 'Indica data e ora.' };
  if (q > adesso()) return { errore: 'La data e l\'ora sono nel futuro.' };
  if (!chi || !descrizione) return { errore: 'Indica chi e che cosa è successo.' };
  if (come && !['P', 'T', 'R'].includes(come)) return { errore: 'Scegli come è arrivata l\'informazione.' };
  const scritte = testo(f, 'coordinate'), punto = leggiCoordinate(scritte);
  let coord: (string | null)[] = [salvabile(scritte), null];
  if (id) {
    const [prima] = await leggi<{ quando: string; origine: string | null; coordinate1: string | null; coordinate2: string | null }>('SELECT quando, chi, come, evento, coordinate1, coordinate2, origine FROM cronologico WHERE id = ? AND ricerca_id = ? AND annullata = 0', [id, rid]);
    if (!prima) return { errore: 'Evento non trovato o annullato.' };
    // Le righe registrate prima, in formati non convertibili, si possono salvare senza riscrivere le coordinate.
    if (scritte && !punto && scritte === [prima.coordinate1, prima.coordinate2].filter(Boolean).join(' ')) coord = [prima.coordinate1, prima.coordinate2];
    else if (scritte && !punto) return { errore: `Coordinate non riconosciute: scrivile ${ESEMPI}.` };
    if (prima.origine?.startsWith('squadra:') && prima.quando !== q) return { errore: 'Questo orario viene dalla squadra: correggilo in Composizione squadre, "Orari ed esito".' };
    await scrivi([{ sql: 'UPDATE cronologico SET quando = ?, chi = ?, come = ?, evento = ?, coordinate1 = ?, coordinate2 = ?, importante = ? WHERE id = ? AND ricerca_id = ?', args: [q, chi, come, descrizione, ...coord, importante, id, rid] }, traccia(u, 'evento modificato', id, { prima })]);
  } else if (scritte && !punto) return { errore: `Coordinate non riconosciute: scrivile ${ESEMPI}.` };
  else await scrivi([{ sql: 'INSERT INTO cronologico (quando, chi, come, evento, coordinate1, coordinate2, ricerca_id, inserita_da, inserita_il, importante) VALUES (?,?,?,?,?,?,?,?,?,?)', args: [q, chi, come, descrizione, ...coord, rid, u.firma, adesso(), importante] }]);
  aggiorna();
}
/** Un registro non si cancella: la riga resta, barrata. */
export async function annullaEvento(f: FormData): Promise<Esito> {
  const u = await richiediUtente();
  const rid = numero(f, 'ricerca_id'), id = numero(f, 'id');
  const no = await fermo(u, rid);
  if (no) return { errore: no };
  await scrivi([{ sql: 'UPDATE cronologico SET annullata = 1 WHERE id = ? AND ricerca_id = ?', args: [id, rid] }, traccia(u, 'evento annullato', id)]);
  aggiorna();
}

/* ---------- Simulazione (solo admin) ---------- */

/** Arrivi inventati; senza id si aggiungono alla simulazione appena creata. */
const arrivi = (id: number | null, nuova: string, quanti: number, minuti: number, gia: string[] = []) => inventa(quanti, minuti, gia).map(p => ({
  sql: `INSERT INTO arrivi_prova (simulazione_id, quando, nominativo, grado, ente, specializzazione, provenienza, cellulare, motivi) VALUES (COALESCE(?, ${nuova}),?,?,?,?,?,?,?,?)`,
  args: [id, p.quando, p.nominativo, p.grado, p.ente, p.spec, p.luogo, p.cellulare, p.motivi] }));
/** Toglie una simulazione. Si toccano solo le ricerche nate da lei. */
function cancella(id: number) {
  const sue = 'IN (SELECT id FROM ricerche WHERE prova = ?)';
  return [
    ...svuota(sue, id),
    { sql: 'DELETE FROM presenze WHERE simulazione_id = ?', args: [id] }, { sql: 'DELETE FROM arrivi_prova WHERE simulazione_id = ?', args: [id] },
    { sql: 'DELETE FROM ricerche WHERE prova = ?', args: [id] },
    { sql: 'DELETE FROM simulazioni WHERE id = ?', args: [id] }
  ];
}

export async function creaSimulazione(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const quanti = numero(f, 'quanti'), minuti = Number(f.get('minuti'));
  if (!Number.isInteger(quanti) || quanti < 1 || quanti > 100 || ![0, 5, 10, 30, 60, 120].includes(minuti)) return { errore: 'Scegli da 1 a 100 soccorritori e un tempo dall\'elenco.' };
  // Con una simulazione gia' aperta se ne mandano altri, nella stessa.
  const s = await simulazione();
  if (s) {
    const gia = await leggi<{ nominativo: string }>('SELECT nominativo FROM presenze WHERE simulazione_id = ?1 UNION ALL SELECT nominativo FROM arrivi_prova WHERE simulazione_id = ?1', [s.id]);
    await scrivi([...arrivi(s.id, 'NULL', quanti, minuti, gia.map(x => x.nominativo)), traccia(u, 'simulazione: altri soccorritori', quanti)]);
    await faiArrivare();
    aggiorna();
    return;
  }
  const nuova = '(SELECT MAX(id) FROM simulazioni)';
  await scrivi([
    { sql: 'INSERT INTO simulazioni (creata_il) VALUES (?)', args: [adesso()] },
    ...arrivi(null, nuova, quanti, minuti),
    traccia(u, 'simulazione creata', quanti)
  ]);
  aggiorna();
}

export async function eliminaSimulazione(f: FormData): Promise<Esito> {
  const u = await richiediUtente(true);
  const id = numero(f, 'id');
  if (!id || !(await leggi('SELECT 1 FROM simulazioni WHERE id = ?', [id])).length) return { errore: 'Simulazione non trovata.' };
  await scrivi([...cancella(id), traccia(u, 'simulazione eliminata', id)]);
  await scollegaNonPresenti();
  aggiorna();
  redirect('/');
}
