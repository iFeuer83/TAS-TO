import 'server-only';
import { leggi, scrivi } from './db';
import { adesso } from './tempo';

const COGNOMI = 'ALLASIA BERTONE CAVALLO DUTTO FERRERO GALLO GIORDANO LERDA MARTINI MONDINO NEGRO OLIVERO PELLEGRINO RIBERO ROSSO SERRA TESTA VIALE BIANCO COSTA FERRARI GRECO LOMBARDI MARINO RINALDI VITALE BRUNO COLOMBO GATTI MORETTI'.split(' ');
const NOMI = 'ALESSIA ANDREA BEATRICE CARLO CHIARA DANIELE ELENA FEDERICO GIORGIA GIULIO ILARIA LUCA MARTA MATTEO NICOLA PAOLA PIETRO ROBERTA SARA SIMONE STEFANO TOMMASO VALERIA VITTORIO'.split(' ');
const LUOGHI = ['Torino', 'Ivrea', 'Pinerolo', 'Susa', 'Cuneo', 'Asti', 'Biella', 'Novara', 'Chieri', 'Rivoli', 'Lanzo', 'Alba'];
const GRADI = ['VF', 'VC', 'CS', 'CR', 'VE'];
/** Ente, specializzazione e peso: imita chi si presenta davvero a una ricerca. */
const PROFILI: [string, string, number][] = [
  ['Protezione Civile', 'Unità SAR', 5], ['Protezione Civile', 'Cinofili', 2], ['Protezione Civile', 'ALTRI', 2], ['Volontari', 'Unità SAR', 2], ['Soccorso Alpino', 'Unità SAR', 2], ['Croce Rossa', 'ALTRI', 1], ['118', 'ALTRI', 1], ['Carabinieri', 'Cinofili', 1],
  ['Vigili del Fuoco', 'SAF', 2], ['Vigili del Fuoco', 'SAPR', 1], ['Vigili del Fuoco', 'Cinofili VVF', 1], ['Vigili del Fuoco', 'TAS 1', 1], ['Vigili del Fuoco', 'Sommozzatori VVF', 1], ['Vigili del Fuoco', 'Fluviali VVF', 1]];
const caso = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** "gia" sono i nomi della simulazione in corso: i nuovi non li ripetono, e la numerazione dei cellulari prosegue. */
export function inventa(quanti: number, minuti: number, gia: string[] = []) {
  const urna = PROFILI.flatMap(p => Array<typeof p>(p[2]).fill(p)), usati = new Set<string>(gia.map(x => x.replace(/ TEST$/, '')));
  // Il primo arriva subito; gli altri a caso nell'arco scelto.
  const attese = Array.from({ length: quanti }, (_, i) => (i ? Math.random() * minuti : 0)).sort((a, b) => a - b);
  return attese.map((m, i) => {
    let nome: string;
    do nome = `${caso(COGNOMI)} ${caso(NOMI)}`; while (usati.has(nome));
    usati.add(nome);
    const [ente, spec] = caso(urna), vvf = ente === 'Vigili del Fuoco';
    // Uno su sette sbaglia a compilare, per provare anche le segnalazioni.
    const errore = i % 7 === 3 ? (i % 3) + 1 : 0;
    return {
      // "TEST" impedisce di confonderli, o abbinarli, con persone vere.
      quando: adesso(m), nominativo: `${errore === 1 ? nome.split(' ')[0] : nome} TEST`, grado: vvf ? caso(GRADI) : null, ente: errore === 3 ? null : ente, spec, luogo: caso(LUOGHI),
      cellulare: errore === 2 ? null : `3000000${String(gia.length + i + 1).padStart(3, '0')}`,
      motivi: [null, 'nominativo incompleto', 'cellulare non valido: 12345', 'ente non riconosciuto: Amici della montagna'][errore]
    };
  });
}

/** Fa entrare gli arrivi ormai maturati. Nessun processo in attesa: succede quando qualcuno guarda l'app. */
export async function faiArrivare() {
  const ora = adesso();
  if (!(await leggi('SELECT 1 FROM arrivi_prova WHERE quando <= ? LIMIT 1', [ora])).length) return;
  await scrivi([
    { sql: `INSERT OR IGNORE INTO presenze (id, nominativo, grado, ente, specializzazione, provenienza, cellulare, arrivo, origine, da_controllare, motivi, simulazione_id)
        SELECT 's-' || simulazione_id || '-' || id, nominativo, grado, ente, specializzazione, provenienza, cellulare, quando, 'simulazione', motivi IS NOT NULL, motivi, simulazione_id
        FROM arrivi_prova WHERE quando <= ?`, args: [ora] },
    { sql: 'DELETE FROM arrivi_prova WHERE quando <= ?', args: [ora] }]);
}
