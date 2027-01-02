import 'server-only';
import { leggi } from './db';
import { daGlobal } from './global';
import type { Disegno } from './gmp';
import { luogo } from './luogo';
import { riferimenti } from './riferimenti';
import { nomeSquadra } from './squadre';
import { riapribile } from './tempo';

/* Quadro della situazione per chi guarda da fuori (dirigenti, Prefettura, altri enti).
   Le query non leggono mai nomi, cellulari, provenienze, note, cronologico o posizioni:
   cosi' i dati personali non possono arrivare al dispositivo di chi guarda. */

type Riga = { id: number; comune: string; localita: string | null; stato: 'aperta' | 'chiusa'; chiusa_il: string | null; prova: number; upn: string | null; pua: string | null; ucl: string | null; inizio: string | null };
export type Conta = { nome: string; n: number };
export type SquadraInVista = { id: number; tipo: string; nome: string; missione: string | null; uscita: string | null; rientro: string | null; esito: string | null };

/** Le ricerche vere in corso e, per poco, quella appena chiusa. Le simulazioni le vede solo chi lavora sul gestionale. */
export async function ricerchePerQuadro(conProve: boolean) {
  const tutte = await leggi<Riga>(`SELECT id, comune, localita, stato, chiusa_il, prova, upn, pua, ucl,
    (SELECT MIN(inizio) FROM turni WHERE ricerca_id = ricerche.id) inizio FROM ricerche WHERE prova = 0 OR ? = 1 ORDER BY id DESC`, [conProve ? 1 : 0]);
  return { aperte: tutte.filter(r => r.stato === 'aperta'), chiusa: tutte.find(r => r.stato === 'chiusa' && !r.prova && riapribile(r.chiusa_il)) };
}

const SIGLE = ['UPN', 'PUA', 'UCL', 'PCA'], STATI = ['da battere', 'in battuta', 'battuta', 'area ricerca'];
/** In Global i nomi sono liberi e possono contenere un cognome (es. L2_SAR3_GPSROSSI): passano solo sigle come Z1 o L12. */
export const disegniPuliti = (disegni: Disegno[]): Disegno[] => disegni
  .filter(d => d.tipo !== 'punto' || SIGLE.includes(d.nome))
  .map(d => ({ tipo: d.tipo, punti: d.punti, nome: d.tipo === 'punto' || /^[ZL] ?\d{1,3}[A-Z]?$/i.test(d.nome) ? d.nome : '', stato: STATI.includes(d.stato) ? d.stato : '' }));

export async function quadro(r: Riga) {
  const [gruppi, squadre, global] = await Promise.all([
    leggi<{ ente: string | null; spec: string | null; qui: number; tutti: number }>(
      'SELECT ente, specializzazione spec, SUM(partenza IS NULL) qui, COUNT(*) tutti FROM presenze WHERE ricerca_id = ? AND scartata = 0 GROUP BY ente, specializzazione', [r.id]),
    leggi<{ id: number; tipo: string; numero: string | null; missione: string | null; uscita: string | null; rientro: string | null; esito: string | null }>(
      'SELECT id, tipo, numero, (SELECT tipo || numero FROM missioni WHERE id = squadre.missione_id) missione, uscita, rientro, esito FROM squadre WHERE ricerca_id = ? ORDER BY progressivo', [r.id]),
    daGlobal(r.id)]);
  const somma = (chiave: 'ente' | 'spec', vuoto: string): Conta[] => {
    const m = new Map<string, number>();
    for (const g of gruppi) if (g.qui) m.set(g[chiave] ?? vuoto, (m.get(g[chiave] ?? vuoto) ?? 0) + g.qui);
    return [...m].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, 'it'));
  };
  const peso = (s: { uscita: string | null; rientro: string | null }) => (s.rientro ? 2 : s.uscita ? 0 : 1);
  return {
    presenti: gruppi.reduce((t, g) => t + g.qui, 0), intervenuti: gruppi.reduce((t, g) => t + g.tutti, 0),
    enti: somma('ente', 'Altri'), specialita: somma('spec', 'Non indicata').map(x => (x.nome === 'ALTRI' ? { ...x, nome: 'Altri' } : x)),
    squadre: squadre.map((s): SquadraInVista => ({ id: s.id, tipo: s.tipo, nome: nomeSquadra(s), missione: s.missione, uscita: s.uscita, rientro: s.rientro, esito: s.esito })).sort((a, b) => peso(a) - peso(b)),
    battute: [...new Set(squadre.filter(s => s.esito === 'battuta' && s.missione).map(s => s.missione!))],
    mappa: { disegni: disegniPuliti(global?.disegni ?? []), riferimenti: riferimenti({ upn: r.upn, pua: r.pua, ucl: r.ucl }) },
    luogo: luogo(r)
  };
}
