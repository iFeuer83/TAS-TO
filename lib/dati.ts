import 'server-only';
import { leggi } from './db';
import type { Chiusura } from './esito';
import { nomeSquadra, type Componente, type Missione, type Squadra } from './squadre';

export type Ricerca = { id: number; comune: string; localita: string | null; numero_relazione: string | null; anno_relazione: number | null; stato: 'aperta' | 'chiusa'; coordinate: string | null; upn: string | null; pua: string | null; ucl: string | null; prova: number; inizio: string | null; ritrovata_dove?: string | null; codice?: number | null };
export type Turno = { id: number; ricerca_id: number; turno_tas: string | null; inizio: string; fine: string | null; telefono_pca: string | null; canale_uhf: string | null; canale_vhf: string | null; turno_servizio: string | null; funzionario: string | null; capo_turno: string | null; operatori_tas2: string | null; op_gestionale: string | null; op_global: string | null };
export type Presenza = { id: string; ricerca_id: number | null; nominativo: string; grado: string | null; ente: string | null; specializzazione: string | null; provenienza: string | null; cellulare: string | null; arrivo: string | null; partenza: string | null; da_controllare: number; motivi: string | null };
export type Sospesa = { id: string; nominativo: string; motivi: string | null; partenza: string };

const CAMPI = 'id, ricerca_id, nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, partenza, da_controllare, motivi';

const CAMPI_CHIUSURA = "r.motivo, r.codice, r.ritrovata_il, r.ritrovata_dove, r.ritrovata_squadra, r.ritrovata_altri, r.note_chiusura, (SELECT tipo || ' ' || numero FROM squadre WHERE id = r.ritrovata_squadra) squadra";
export const chiusura = async (id: number) => (await leggi<Chiusura>(`SELECT ${CAMPI_CHIUSURA} FROM ricerche r WHERE r.id = ?`, [id]))[0];

export type Simulazione = { id: number; arrivati: number; in_arrivo: number; ricerca_id: number | null };
/** La simulazione in corso: ce n'e' al massimo una. */
export const simulazione = async () => (await leggi<Simulazione>(`SELECT id, (SELECT COUNT(*) FROM presenze WHERE simulazione_id = s.id AND origine = 'simulazione') arrivati,
  (SELECT COUNT(*) FROM arrivi_prova WHERE simulazione_id = s.id) in_arrivo, (SELECT MAX(id) FROM ricerche WHERE prova = s.id) ricerca_id FROM simulazioni s ORDER BY id DESC LIMIT 1`))[0] as Simulazione | undefined;

export const ricerche = () => leggi<Ricerca & { presenti: number; totale: number; squadre: number; chiusa_il: string | null } & Chiusura>(
  `SELECT r.id, r.comune, r.localita, r.numero_relazione, r.anno_relazione, r.stato, r.coordinate, r.upn, r.pua, r.ucl, r.prova, r.chiusa_il,
     ${CAMPI_CHIUSURA},
     (SELECT COUNT(*) FROM presenze WHERE ricerca_id = r.id AND scartata = 0) totale,
     (SELECT COUNT(*) FROM squadre WHERE ricerca_id = r.id) squadre,
     (SELECT MIN(inizio) FROM turni WHERE ricerca_id = r.id) inizio,
     (SELECT COUNT(*) FROM presenze WHERE ricerca_id = r.id AND partenza IS NULL AND scartata = 0) presenti
   FROM ricerche r ORDER BY r.stato, r.id DESC`);

export async function ricerca(id: number) {
  const [r] = await leggi<Ricerca>(
    `SELECT id, comune, localita, numero_relazione, anno_relazione, stato, coordinate, upn, pua, ucl, prova, ritrovata_dove, codice,
       (SELECT MIN(inizio) FROM turni WHERE ricerca_id = ricerche.id) inizio
     FROM ricerche WHERE id = ?`, [id]);
  return r as Ricerca | undefined;
}
export const turni = (id: number) => leggi<Turno>('SELECT * FROM turni WHERE ricerca_id = ? ORDER BY inizio, id', [id]);

/** Registrazioni da assegnare. Quelle simulate restano sempre separate da quelle vere. */
export const inAttesa = (simulazione = 0) => leggi<Presenza>(
  `SELECT ${CAMPI} FROM presenze WHERE ricerca_id IS NULL AND scartata = 0 AND simulazione_id IS ? ORDER BY arrivo, id`, [simulazione || null]);

export const presenti = (id: number) => leggi<Presenza>(
  `SELECT ${CAMPI} FROM presenze WHERE ricerca_id = ? AND partenza IS NULL AND scartata = 0 ORDER BY arrivo, id`, [id]);

/** Chi era presente durante il turno. Il primo e l'ultimo turno non hanno limite
 *  all'esterno, cosi' nessun nominativo resta fuori da tutti i turni. */
export function elenco(t: Turno, tutti: Turno[]) {
  const i = tutti.findIndex(x => x.id === t.id);
  const da = i > 0 ? t.inizio : '';
  const a = i < tutti.length - 1 ? (t.fine ?? tutti[i + 1].inizio) : '9999';
  return leggi<Presenza>(
    `SELECT ${CAMPI} FROM presenze WHERE ricerca_id = ? AND scartata = 0
       AND (arrivo IS NULL OR arrivo < ?) AND (partenza IS NULL OR partenza >= ?)
     ORDER BY arrivo, id`, [t.ricerca_id, a, da]);
}

/** Partenze del modulo che lo script non ha saputo abbinare. */
export const partenzeSospese = async (): Promise<Sospesa[]> => (await leggi<{ id: string; nominativo: string; motivi: string | null; originale: string }>(
  `SELECT id, nominativo, motivi, originale FROM risposte_modulo WHERE tipo = 'partenza' AND stato = 'da_controllare' ORDER BY id`))
  .map(({ originale, ...r }) => ({ ...r, partenza: oraModulo(JSON.parse(originale).partenza) }));

function oraModulo(s: string) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2})[.:](\d{2})/.exec(s ?? '');
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')} ${m[4].padStart(2, '0')}:${m[5]}` : '';
}

export async function voci() {
  const v = await leggi<{ tipo: string; voce: string }>('SELECT DISTINCT tipo, voce FROM voci_modulo ORDER BY voce COLLATE NOCASE');
  return { enti: v.filter(x => x.tipo === 'ente').map(x => x.voce), spec: v.filter(x => x.tipo === 'spec').map(x => x.voce) };
}

const CAMPI_SQUADRA = 's.id, s.turno_id, s.progressivo, s.tipo, s.numero, s.missione_id, (SELECT tipo || numero FROM missioni WHERE id = s.missione_id) missione, s.uscita, s.inizio_battuta, s.termine_battuta, s.rientro, s.esito, s.note';
async function conComponenti(righe: Omit<Squadra, 'componenti'>[]): Promise<Squadra[]> {
  if (!righe.length) return [];
  const c = await leggi<Componente & { squadra_id: number }>(
    `SELECT c.squadra_id, c.presenza_id, c.gps, c.radio, p.nominativo, p.grado, p.ente, p.specializzazione, p.cellulare
     FROM squadra_componenti c JOIN presenze p ON p.id = c.presenza_id
     WHERE c.squadra_id IN (${righe.map(() => '?').join(',')}) ORDER BY c.squadra_id, c.posizione`, righe.map(r => r.id));
  return righe.map(r => ({ ...r, componenti: c.filter(x => x.squadra_id === r.id) }));
}
/** Squadre del turno, piu' quelle dei turni precedenti non rientrate prima del suo inizio. */
export async function squadre(t: Turno, tutti: Turno[]) {
  const prima = tutti.slice(0, tutti.findIndex(x => x.id === t.id)).map(x => x.id);
  return conComponenti(await leggi(
    `SELECT ${CAMPI_SQUADRA} FROM squadre s WHERE s.ricerca_id = ? AND (s.turno_id = ?
       ${prima.length ? `OR (s.turno_id IN (${prima.map(() => '?').join(',')}) AND (s.rientro IS NULL OR s.rientro > ?))` : ''})
     ORDER BY s.progressivo`, [t.ricerca_id, t.id, ...(prima.length ? [...prima, t.inizio] : [])]));
}
export async function squadra(id: number, ricercaId: number) {
  return (await conComponenti(await leggi(`SELECT ${CAMPI_SQUADRA} FROM squadre s WHERE s.id = ? AND s.ricerca_id = ?`, [id, ricercaId])))[0] as Squadra | undefined;
}
/** Squadre non ancora rientrate, comprese quelle pronte ma non uscite. */
export const squadreAttive = async (ricercaId: number) => conComponenti(await leggi(
  `SELECT ${CAMPI_SQUADRA} FROM squadre s WHERE s.ricerca_id = ? AND s.rientro IS NULL ORDER BY s.progressivo`, [ricercaId]));

export async function missioni(ricercaId: number): Promise<Missione[]> {
  const [m, s] = await Promise.all([
    leggi<{ id: number; nome: string }>('SELECT id, tipo || numero nome FROM missioni WHERE ricerca_id = ? ORDER BY tipo DESC, numero', [ricercaId]),
    leggi<{ id: number; missione_id: number; tipo: string; numero: string; uscita: string | null; rientro: string | null; esito: string | null }>(
      'SELECT id, missione_id, tipo, numero, uscita, rientro, esito FROM squadre WHERE ricerca_id = ? AND missione_id IS NOT NULL ORDER BY COALESCE(uscita, \'9999\'), progressivo', [ricercaId])]);
  return m.map(x => ({ ...x, passaggi: s.filter(y => y.missione_id === x.id).map(y => ({ squadra_id: y.id, squadra: nomeSquadra(y), uscita: y.uscita, rientro: y.rientro, esito: y.esito })) }));
}

export const squadreUscite = (ricercaId: number) => leggi<{ id: number; tipo: string; numero: string; missione: string | null; rientro: string | null }>(
  `SELECT ${CAMPI_SQUADRA} FROM squadre s WHERE s.ricerca_id = ? AND s.uscita IS NOT NULL ORDER BY s.progressivo`, [ricercaId]);

export type Evento = { id: number; quando: string; chi: string; come: string | null; evento: string; coordinate1: string | null; coordinate2: string | null; annullata: number; origine: string | null; importante: number };
export const cronologico = (ricercaId: number) => leggi<Evento>('SELECT id, quando, chi, come, evento, coordinate1, coordinate2, annullata, origine, importante FROM cronologico WHERE ricerca_id = ? ORDER BY quando, id', [ricercaId]);

export type ChiusuraStorica = Omit<Chiusura, 'ritrovata_squadra'> & { id: number; chiusa_il: string; chiusa_da: string | null; riaperta_il: string | null; riaperta_da: string | null; motivo_riapertura: string | null };
export const chiusure = (ricercaId: number) => leggi<ChiusuraStorica>('SELECT * FROM chiusure WHERE ricerca_id = ? ORDER BY id DESC', [ricercaId]);

export const operatoriTas = () => leggi<{ id: number; nome: string }>('SELECT id, nome FROM operatori_tas ORDER BY nome');

/** Momento dell'invio dal modulo; per chi e' stato inserito a mano, l'ora di arrivo. */
export const REGISTRATA = "COALESCE((SELECT registrata_il FROM risposte_modulo WHERE id = presenze.risposta_arrivo), arrivo, '')";
export const SENZA_RICERCA = 'ricerca_id IS NULL AND simulazione_id IS NULL';
/** Risposte del modulo ancora con dati personali ma senza un soccorritore collegato. */
export const ORFANE = "originale <> '{}' AND NOT EXISTS (SELECT 1 FROM presenze p WHERE p.risposta_arrivo = risposte_modulo.id OR p.risposta_partenza = risposte_modulo.id)";
export type DaPulire = { id: string; nominativo: string; quando: string; scartata: number; recente: number };
export const daPulire = (limite: string) => leggi<DaPulire>(`SELECT id, nominativo, substr(${REGISTRATA}, 1, 16) quando, scartata, ${REGISTRATA} >= ? recente FROM presenze WHERE ${SENZA_RICERCA} ORDER BY quando`, [limite]);
export const orfane = async (limite: string) => (await leggi<{ n: number }>(`SELECT COUNT(*) n FROM risposte_modulo WHERE ${ORFANE} AND COALESCE(registrata_il, '') < ?`, [limite]))[0].n;

export const telefoniPca = () => leggi<{ nome: string; numero: string }>('SELECT nome, numero FROM telefoni_pca ORDER BY nome');
