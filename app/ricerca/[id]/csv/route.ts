import { elenco } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { dataOra } from '@/lib/tempo';
/** L'apostrofo impedisce a Excel di interpretare un testo come formula. */
const cella = (v: string | null) => `"${(v ?? '').replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""')}"`;
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const turno = new URL(req.url).searchParams.get('turno') ?? undefined;
  const { ricerca: r, turni, turno: t } = await contesto(params, Promise.resolve({ turno }));
  const righe = (await elenco(t, turni)).map((p, i) => [String(i + 1), p.nominativo + (p.grado ? ` (${p.grado})` : ''), p.ente, p.specializzazione, p.provenienza, p.cellulare, dataOra(p.arrivo), dataOra(p.partenza)]);
  const testo = [['N°', 'COGNOME NOME (GRADO)', 'ENTE / AMMINISTRAZIONE', 'SPECIALIZZAZIONE / RUOLO', 'PROVENIENZA', 'CELLULARE', 'ORA ARRIVO', 'ORA PARTENZA'], ...righe].map(x => x.map(cella).join(';')).join('\r\n');
  return new Response('\ufeff' + testo, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="elenco_${r.id}_${t.inizio.slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' } });
}
