import 'server-only';
import { leggi } from './db';

export type Ricerca = { id: number; comune: string; localita: string | null; numero_relazione: string | null; anno_relazione: number | null; stato: 'aperta' | 'chiusa'; inizio: string | null };
export type Turno = { id: number; ricerca_id: number; turno_tas: string | null; inizio: string; fine: string | null; telefono_pca: string | null; canale_uhf: string | null; canale_vhf: string | null; turno_servizio: string | null; funzionario: string | null; capo_turno: string | null; operatori_tas2: string | null };
export type Presenza = { id: string; ricerca_id: number | null; nominativo: string; grado: string | null; ente: string | null; specializzazione: string | null; provenienza: string | null; cellulare: string | null; arrivo: string | null; partenza: string | null; da_controllare: number; motivi: string | null };
export type Sospesa = { id: string; nominativo: string; motivi: string | null; partenza: string };

const CAMPI = 'id, ricerca_id, nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, partenza, da_controllare, motivi';

export const ricerche = () => leggi<Ricerca & { presenti: number }>(
  `SELECT r.id, r.comune, r.localita, r.numero_relazione, r.anno_relazione, r.stato,
     (SELECT MIN(inizio) FROM turni WHERE ricerca_id = r.id) inizio,
     (SELECT COUNT(*) FROM presenze WHERE ricerca_id = r.id AND partenza IS NULL AND scartata = 0) presenti
   FROM ricerche r ORDER BY r.stato, r.id DESC`);

export async function ricerca(id: number) {
  const [r] = await leggi<Ricerca>(
    `SELECT id, comune, localita, numero_relazione, anno_relazione, stato,
       (SELECT MIN(inizio) FROM turni WHERE ricerca_id = ricerche.id) inizio
     FROM ricerche WHERE id = ?`, [id]);
  return r as Ricerca | undefined;
}
export const turni = (id: number) => leggi<Turno>('SELECT * FROM turni WHERE ricerca_id = ? ORDER BY inizio, id', [id]);

export const inAttesa = () => leggi<Presenza>(
  `SELECT ${CAMPI} FROM presenze WHERE ricerca_id IS NULL AND scartata = 0 ORDER BY arrivo, id`);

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
