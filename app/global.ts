'use server';
import { revalidatePath } from 'next/cache';
import { richiediUtente } from '@/lib/auth';
import { leggi, scrivi } from '@/lib/db';
import { leggiCoordinate, salvabile } from '@/lib/coordinate';
import { fermo } from '@/lib/posti';
import { adesso } from '@/lib/tempo';
import type { Disegno } from '@/lib/gmp';

const aperta = async (id: number) => (await leggi("SELECT 1 FROM ricerche WHERE id = ? AND stato = 'aperta'", [id])).length > 0;
const punto = (p: unknown) => Array.isArray(p) && p.length === 2 && p[0] > 35 && p[0] < 48 && p[1] > 6 && p[1] < 19;

const PAUSA = 'In pausa: questo PC è in sola consultazione. Prendi la postazione Global Mapper e riparte da solo.';
/** Il PC di Global resta spesso senza nessuno davanti al gestionale: dopo un cambio turno la sua cartella continua ad aggiornare, finche' un altro PC non prende quella postazione. */
const eraGlobal = async (id: number, pc: string | null) => {
  const [ora, prima] = await leggi<{ pc: string | null }>("SELECT (SELECT pc FROM postazioni WHERE turno_id = t.id AND posto = 'op_global') pc FROM turni t WHERE ricerca_id = ? ORDER BY inizio DESC, id DESC LIMIT 2", [id]);
  return !!pc && !ora?.pc && prima?.pc === pc;
};
/** Disegni letti dal pacchetto di Global Mapper. Arrivano dal browser: si ricontrollano. */
export async function inviaGlobal(id: number, file: string, salvato: string, disegni: Disegno[], sistema: string): Promise<{ errore?: string; fine?: boolean }> {
  const u = await richiediUtente();
  if (!await aperta(id)) return { fine: true };
  if (await fermo(u, id) && !await eraGlobal(id, u.pc)) return { errore: PAUSA };
  if (!Array.isArray(disegni) || disegni.length > 1000) return { errore: 'Troppi disegni nel file.' };
  const buoni = disegni.flatMap(d => ['zona', 'linea', 'punto'].includes(d?.tipo) && Array.isArray(d.punti) && d.punti.length > 0 && d.punti.length <= 5000 && d.punti.every(punto)
    ? [{ tipo: d.tipo, nome: String(d.nome).slice(0, 60), stato: String(d.stato).slice(0, 30), punti: d.punti }] : []);
  if (!buoni.length) return { errore: 'Nessun disegno utilizzabile.' };
  // UPN, PUA e UCL si compilano da soli. Un valore scritto a mano non si tocca: si aggiorna
  // solo il campo vuoto o quello che aveva messo Global la volta prima.
  const [prima] = await leggi<{ disegni: string }>('SELECT disegni FROM global_mappa WHERE ricerca_id = ?', [id]);
  const [ora] = await leggi<Record<'upn' | 'pua' | 'ucl', string | null>>('SELECT upn, pua, ucl FROM ricerche WHERE id = ?', [id]);
  const dove = (elenco: Disegno[], sigla: string) => {
    const d = elenco.find(x => x.tipo === 'punto' && (x.nome === 'PCA' ? 'UCL' : x.nome) === sigla);
    return d ? salvabile(`${d.punti[0][0].toFixed(7)}, ${d.punti[0][1].toFixed(7)}`) : null;
  };
  // Salvando il modulo le cifre vengono arrotondate: conta la distanza, non il testo.
  const stesso = (a: string | null, b: string | null) => {
    const p = leggiCoordinate(a), q = leggiCoordinate(b);
    return !!p && !!q && Math.hypot((p.lat - q.lat) * 111132, (p.lon - q.lon) * 78000) < 2;
  };
  const compila = (['upn', 'pua', 'ucl'] as const).flatMap(k => {
    const nuovo = dove(buoni, k.toUpperCase()), vecchio = prima ? dove(JSON.parse(prima.disegni), k.toUpperCase()) : null;
    // Il nome della colonna viene dall'elenco fisso qui sopra.
    return nuovo && nuovo !== ora[k] && (!ora[k] || stesso(ora[k], vecchio)) ? [{ sql: `UPDATE ricerche SET ${k} = ? WHERE id = ?`, args: [nuovo, id] }] : [];
  });
  await scrivi([...compila, { sql: 'INSERT INTO global_mappa (ricerca_id, file, salvato, visto_il, da, disegni, sistema) VALUES (?,?,?,?,?,?,?) ON CONFLICT (ricerca_id) DO UPDATE SET file = excluded.file, salvato = excluded.salvato, visto_il = excluded.visto_il, da = excluded.da, disegni = excluded.disegni, sistema = excluded.sistema',
    args: [id, String(file).slice(0, 120), String(salvato).slice(0, 16), adesso(), u.firma, JSON.stringify(buoni), String(sistema).slice(0, 80)] }]);
  revalidatePath('/', 'layout');
  return {};
}

/** Il PC di Global e' ancora collegato. */
export async function vivoGlobal(id: number): Promise<{ errore?: string; fine?: boolean; manca?: boolean }> {
  const u = await richiediUtente();
  if (!await aperta(id)) return { fine: true };
  if (await fermo(u, id) && !await eraGlobal(id, u.pc)) return { errore: PAUSA };
  if (!(await leggi('SELECT 1 FROM global_mappa WHERE ricerca_id = ?', [id])).length) return { manca: true };
  await scrivi([{ sql: 'UPDATE global_mappa SET visto_il = ? WHERE ricerca_id = ?', args: [adesso(), id] }]);
  return {};
}
