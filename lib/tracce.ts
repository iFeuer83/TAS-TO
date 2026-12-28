import 'server-only';
import { leggi } from './db';

export type Segnalazione = { id: number; presenza_id: string; nominativo: string; squadra: string | null; tipo: string; quando: string; lat: number | null; lon: number | null; testo: string | null; foto: string | null; presa_da: string | null };
export const segnalazioni = (id: number) => leggi<Segnalazione>('SELECT id, presenza_id, nominativo, squadra, tipo, quando, lat, lon, testo, foto, presa_da FROM segnalazioni WHERE ricerca_id = ? ORDER BY id DESC', [id]);

export type Traccia = { id: string; nome: string; tratti: [number, number, number][][] };
/** Percorsi per persona; una pausa di oltre 10 minuti apre un nuovo tratto, per non disegnare linee inventate. */
export async function tracce(ricercaId: number): Promise<Traccia[]> {
  const righe = await leggi<{ id: string; nome: string; minuto: number; lat: number; lon: number }>(
    'SELECT t.presenza_id id, p.nominativo nome, t.minuto, t.lat, t.lon FROM tracce t JOIN presenze p ON p.id = t.presenza_id WHERE t.ricerca_id = ? ORDER BY p.nominativo, t.presenza_id, t.minuto', [ricercaId]);
  const tutte: Traccia[] = [];
  let prima = 0;
  for (const r of righe) {
    let t = tutte[tutte.length - 1];
    if (t?.id !== r.id) { tutte.push(t = { id: r.id, nome: r.nome, tratti: [] }); prima = 0; }
    if (!prima || r.minuto - prima > 10) t.tratti.push([]);
    t.tratti[t.tratti.length - 1].push([r.lat, r.lon, r.minuto]);
    prima = r.minuto;
  }
  return tutte;
}
