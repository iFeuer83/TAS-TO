import 'server-only';
import { scrivi } from './db';
import { adesso } from './tempo';

/**
 * Con una sola ricerca aperta del suo genere (vera o simulata) chi si registra entra da solo.
 * Se ce n'e' piu' di una si sceglie a mano. Per le ricerche vere valgono solo gli arrivi vicini ai turni,
 * cosi' le vecchie registrazioni rimaste in sospeso non finiscono in un intervento nuovo.
 */
export async function assegnaAttesa(ricercaId: number, prova: number) {
  await scrivi([{
    sql: `UPDATE presenze SET ricerca_id = ?1 WHERE ricerca_id IS NULL AND scartata = 0 AND simulazione_id IS ?2
      AND (SELECT COUNT(*) FROM ricerche WHERE stato = 'aperta' AND (prova = 0) = (?3 = 0)) = 1
      AND (?3 <> 0 OR EXISTS (SELECT 1 FROM turni t WHERE t.ricerca_id = ?1
        AND datetime(presenze.arrivo) BETWEEN datetime(t.inizio, '-12 hours') AND datetime(COALESCE(t.fine, ?4), '+12 hours')))`,
    args: [ricercaId, prova || null, prova, adesso()]
  }]);
}
