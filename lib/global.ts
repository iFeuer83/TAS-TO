import 'server-only';
import { leggi } from './db';
import { adesso, oreTra } from './tempo';
import type { Disegno } from './gmp';

/** Ultimi disegni arrivati da Global Mapper per una ricerca. */
export async function daGlobal(id: number) {
  const [r] = await leggi<{ file: string; salvato: string; visto_il: string; disegni: string; sistema: string | null }>('SELECT file, salvato, visto_il, disegni, sistema FROM global_mappa WHERE ricerca_id = ?', [id]);
  if (!r) return null;
  return { sistema: r.sistema, file: r.file, salvato: r.salvato, fermo: oreTra(r.visto_il, adesso()) * 60 > 3, visto: r.visto_il, disegni: JSON.parse(r.disegni) as Disegno[] };
}
