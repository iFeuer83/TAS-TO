/** Ora italiana nel formato del database: "2026-12-23 08:30". */
export function adesso(traMinuti = 0): string {
  return new Date(Date.now() + traMinuti * 60000).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 16);
}
export const perInput = (s?: string | null) => (s ? s.replace(' ', 'T') : '');
export function dataOra(s?: string | null) {
  if (!s) return '';
  const [d, o] = s.split(' ');
  return `${d.split('-').reverse().join('/')} ${o ?? ''}`.trim();
}
/** Solo l'ora se il giorno e' quello del turno, altrimenti anche giorno e mese. */
export function oraBreve(s: string | null, giorno: string) {
  if (!s) return '';
  const [d, o] = s.split(' ');
  return d === giorno.slice(0, 10) ? o : `${d.slice(8)}/${d.slice(5, 7)} ${o}`;
}
export function oreTra(a: string, b: string) {
  const ms = (x: string) => Date.parse(x.replace(' ', 'T') + ':00Z');
  return (ms(b) - ms(a)) / 3600000;
}

/** Entro questo tempo anche un operatore puo' riaprire una ricerca chiusa per sbaglio. */
export const ORE_RIAPERTURA = 24;
export const riapribile = (chiusaIl: string | null) => !!chiusaIl && oreTra(chiusaIl, adesso()) <= ORE_RIAPERTURA;
/** Le registrazioni piu' giovani di cosi' si cancellano solo con una scelta esplicita. */
export const ORE_RECENTI = 12;
