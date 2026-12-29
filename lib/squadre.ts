import { oreTra } from './tempo';
/** Prima le squadre piu' frequenti. */
export const TIPI = ['SAR', 'CINO', 'SAF', 'SAPR', 'FLU', 'SMZ', 'SA', 'ELI', 'PORTO'];
export const MISSIONI = [['Z', 'Zona'], ['L', 'Linea'], ['P', 'Punto']] as const;
export const MAX_COMPONENTI = 15;
export const PROPRIO = 'PROPRIO';
/** "07" e "7" sono lo stesso GPS. */
export const pulisciGps = (s?: string | null) => String(s ?? '').trim().toUpperCase().replace(/^0+(?=\d+$)/, '') || null;
export const nomeGps = (g: string | null) => (g === PROPRIO ? 'proprio' : g ?? '');
export const ORE_BATTUTA = 3;
export const TAPPE = [['uscita', 'Uscita PCA'], ['inizio_battuta', 'Inizio battuta'], ['termine_battuta', 'Termine battuta'], ['rientro', 'Rientro PCA']] as const;
export type Tappa = (typeof TAPPE)[number][0];
export type Orari = Record<Tappa, string | null>;
export type Componente = { presenza_id: string; nominativo: string; grado: string | null; ente: string | null; specializzazione: string | null; cellulare: string | null; gps: string | null; radio: string | null };
export type Squadra = Orari & { id: number; turno_id: number; progressivo: number; tipo: string; numero: string | null; missione_id: number | null; missione: string | null; esito: string | null; note: string | null; componenti: Componente[] };

export const nomeSquadra = (s: { tipo: string; numero: string | null }) => `${s.tipo} ${s.numero ?? ''}`.trim();
/** Una zona, linea o punto: il nome e' unico nella ricerca, ma puo' essere battuta piu' volte. */
export type Missione = { id: number; nome: string; passaggi: { squadra_id: number; squadra: string; uscita: string | null; rientro: string | null; esito: string | null }[] };
export const eFuori = (s: Orari) => !!s.uscita && !s.rientro;
/** Ore di battuta. Se manca l'inizio battuta si parte, per prudenza, dall'uscita. */
export function oreBattuta(s: Orari, ora: string) {
  const da = s.inizio_battuta ?? s.uscita;
  return da ? Math.max(0, oreTra(da, s.termine_battuta ?? s.rientro ?? ora)) : 0;
}
export const oltreLimite = (s: Orari, ora: string) => eFuori(s) && oreBattuta(s, ora) > ORE_BATTUTA;
export const durata = (ore: number) => { const m = Math.floor(ore * 60 + 1e-6); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
/** Prima tappa ancora da segnare. */
export const prossima = (s: Orari) => TAPPE.find(([k], i) => !s[k] && TAPPE.slice(i).every(([x]) => !s[x]));

/** Specializzazioni che ci si aspetta in una squadra specialistica. La SAR e' generica e non ne richiede. */
const SPECIALITA: Record<string, string[]> = {
  CINO: ['Cinofili'], SAF: ['SAF'], SAPR: ['SAPR'], FLU: ['Fluviali'], SMZ: ['Sommozzatori'], SA: ['SA'], ELI: ['Elicottero'], PORTO: ['Portuali']
};
/** Avviso (non un blocco) se nessun componente ha la specialita' della squadra. */
export function senzaSpecialista(tipo: string, specializzazioni: (string | null)[]) {
  const attese = SPECIALITA[tipo];
  if (!attese || !specializzazioni.length || specializzazioni.some(x => attese.includes((x ?? '').replace(/ VVF$/, '')))) return null;
  return `Nella squadra ${tipo} non c'è nessuno con specializzazione ${attese.join(' o ')}: forse non è opportuno aprirla.`;
}

/** Il cognome e' la prima parte del nominativo; "DE LUCA", "DI MARCO" e simili restano interi. */
const cognome = (nominativo: string) => {
  const p = nominativo.toUpperCase().trim().split(/\s+/);
  const n = p.length > 2 && /^(DE|DI|DA|DEL|DELLA|DELLE|DEGLI|DAL|DALLA|LA|LE|LI|LO|VAN|VON|SAN|SANTA)$/.test(p[0]) ? 2 : 1;
  return p.slice(0, n).join('').normalize('NFD').replace(/[^A-Z0-9]/g, '');
};
/**
 * Come vanno chiamate in Global Mapper le tracce di una squadra: MISSION_SIGLA(numero)_GPS(numero o cognome).
 * Senza mission resta SIGLA_GPS. I droni esportano un KML/KMZ, senza numero di GPS.
 */
export function nomiTracce(s: Pick<Squadra, 'tipo' | 'numero' | 'missione' | 'componenti'>): string[] {
  const base = [s.missione, `${s.tipo}${s.numero ?? ''}`].filter(Boolean).join('_');
  if (s.tipo === 'SAPR') return [base];
  const gps = s.componenti.flatMap(c => (c.gps ? [c.gps === PROPRIO ? cognome(c.nominativo) : c.gps.replace(/[^A-Z0-9]/gi, '')] : []));
  // Un solo suggerimento: il GPS del team leader (primo in elenco), altrimenti il primo assegnato.
  return gps.slice(0, 1).map(g => `${base}_GPS${g}`);
}
