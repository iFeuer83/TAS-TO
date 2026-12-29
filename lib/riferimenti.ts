import { leggiCoordinate } from './coordinate';

export const RIFERIMENTI = [['upn', 'UPN', 'Ultimo punto noto'], ['pua', 'PUA', 'Punto di ultimo avvistamento']] as const;
export type Riferimento = { sigla: 'UPN' | 'PUA'; nome: string; lat: number; lon: number };
/** I punti della persona cercata gia' inseriti, pronti per la mappa. */
export const riferimenti = (r: { upn: string | null; pua: string | null }): Riferimento[] => RIFERIMENTI.flatMap(([k, sigla, nome]) => {
  const p = leggiCoordinate(r[k]);
  return p ? [{ sigla, nome, ...p }] : [];
});
