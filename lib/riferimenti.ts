import { leggiCoordinate } from './coordinate';

export const RIFERIMENTI = [['upn', 'UPN', 'Ultimo punto noto'], ['pua', 'PUA', 'Punto di ultimo avvistamento']] as const;
export type Riferimento = { sigla: 'UPN' | 'PUA' | 'RIT'; nome: string; lat: number; lon: number };
/** UPN e PUA della persona cercata e, a ricerca chiusa, il punto di ritrovamento. */
export const riferimenti = (r: { upn: string | null; pua: string | null; stato?: string; ritrovata_dove?: string | null }): Riferimento[] => [
  ...RIFERIMENTI.map(([k, sigla, nome]) => ({ sigla, nome, dove: r[k] })),
  // Se la ricerca viene riaperta il vecchio ritrovamento non va piu' mostrato.
  { sigla: 'RIT' as const, nome: 'Punto di ritrovamento', dove: r.stato === 'chiusa' ? r.ritrovata_dove : null }
].flatMap(({ sigla, nome, dove }) => {
  const p = leggiCoordinate(dove);
  return p ? [{ sigla, nome, ...p }] : [];
});
