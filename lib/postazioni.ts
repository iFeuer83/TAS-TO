/** Le due postazioni degli operatori TAS 2: nome del campo, testo breve. */
export const POSTAZIONI = [['op_gestionale', 'Gestionale'], ['op_global', 'Global Mapper']] as const;
export type Postazioni = { op_gestionale: string | null; op_global: string | null };
export const nomiTurno = (s: string | null) => (s ?? '').split(',').map(x => x.trim()).filter(Boolean);
/** "Gestionale e Global Mapper", oppure vuoto se l'operatore non ha una postazione. */
export const doveSta = (t: Postazioni, nome: string) => POSTAZIONI.filter(([k]) => t[k] === nome).map(([, v]) => v).join(' e ');
