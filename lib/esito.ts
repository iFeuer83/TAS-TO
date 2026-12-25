export const MOTIVI = [['ritrovamento', 'Persona ritrovata'], ['rientro', 'Persona rientrata da sola'], ['sospensione', 'Ricerca sospesa'], ['altro', 'Altro motivo']] as const;
/** Codici di gravita' sanitaria. */
export const CODICI = [['0', 'illesa'], ['1', 'poco grave'], ['2', 'media gravità'], ['3', 'pericolo di vita'], ['4', 'deceduta']] as const;
export type Chiusura = { motivo: string | null; codice: number | null; ritrovata_il: string | null; ritrovata_dove: string | null; ritrovata_squadra: number | null; squadra: string | null; ritrovata_altri: string | null; note_chiusura: string | null };
export const nomeMotivo = (m: string | null) => MOTIVI.find(([k]) => k === m)?.[1] ?? '';
export const nomeCodice = (c: number | null) => (c === null ? '' : `codice ${c}, ${CODICI[c]?.[1]}`);
export function riassunto(c: Chiusura) {
  if (!c.motivo) return '';
  return [nomeMotivo(c.motivo), c.motivo === 'ritrovamento' && nomeCodice(c.codice), c.motivo === 'ritrovamento' && (c.squadra ?? c.ritrovata_altri) && `da ${c.squadra ?? c.ritrovata_altri}`].filter(Boolean).join(', ');
}

export const RIAPERTURE = ['Chiusa per errore', 'Nuove segnalazioni', 'Ripresa delle ricerche'];
/** I turni dei Vigili del Fuoco. */
export const TURNI_TAS = ['A', 'B', 'C', 'D'];
/** Canali radio VHF: prima quelli usati di solito, poi tutti gli altri. */
export const VHF_PRINCIPALI = [56, 72, 60, 80];
export const CANALI_VHF = 120;
export const REPARTO = 'Comando Vigili del Fuoco Torino - Nucleo TAS';
