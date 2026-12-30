import { leggiCoordinate } from './coordinate';

export const RIFERIMENTI = [['upn', 'UPN', 'Ultimo punto noto'], ['pua', 'PUA', 'Punto di ultimo avvistamento'], ['ucl', 'UCL', 'Posizione UCL']] as const;
export type Riferimento = { sigla: 'UPN' | 'PUA' | 'UCL' | 'RIT'; nome: string; lat: number; lon: number; codice?: number | null };
/** UPN e PUA della persona cercata e, a ricerca chiusa, il punto di ritrovamento. */
export const riferimenti = (r: { upn: string | null; pua: string | null; ucl: string | null; stato?: string; ritrovata_dove?: string | null; codice?: number | null }): Riferimento[] => [
  ...RIFERIMENTI.map(([k, sigla, nome]) => ({ sigla, nome, dove: r[k] })),
  // Se la ricerca viene riaperta il vecchio ritrovamento non va piu' mostrato.
  { sigla: 'RIT' as const, nome: 'Punto di ritrovamento', dove: r.stato === 'chiusa' ? r.ritrovata_dove : null }
].flatMap(({ sigla, nome, dove }) => {
  const p = leggiCoordinate(dove);
  // Il ritrovamento prende il colore del codice INDIA.
  const c = sigla === 'RIT' && r.codice !== null && r.codice !== undefined ? Number(r.codice) : null;
  return p ? [{ sigla, nome: c === null ? nome : `${nome}: INDIA ${c}`, codice: c, ...p }] : [];
});
