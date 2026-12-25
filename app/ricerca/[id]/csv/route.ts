import { csv } from '@/lib/csv';
import { elenco } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { dataOra } from '@/lib/tempo';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const turno = new URL(req.url).searchParams.get('turno') ?? undefined;
  const { ricerca: r, turni, turno: t } = await contesto(params, Promise.resolve({ turno }));
  const righe = (await elenco(t, turni)).map((p, i) => [String(i + 1), p.nominativo + (p.grado ? ` (${p.grado})` : ''), p.ente, p.specializzazione, p.provenienza, p.cellulare, dataOra(p.arrivo), dataOra(p.partenza)]);
  return csv(`elenco_${r.id}_${t.inizio.slice(0, 10)}`, ['N°', 'COGNOME NOME (GRADO)', 'ENTE / AMMINISTRAZIONE', 'SPECIALIZZAZIONE / RUOLO', 'PROVENIENZA', 'CELLULARE', 'ORA ARRIVO', 'ORA PARTENZA'], righe);
}
