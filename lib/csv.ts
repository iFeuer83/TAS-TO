/** L'apostrofo impedisce a Excel di interpretare un testo come formula. */
const cella = (v: string | null) => `"${(v ?? '').replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""')}"`;
export function csv(nome: string, titoli: string[], righe: (string | null)[][]) {
  return new Response('\ufeff' + [titoli, ...righe].map(x => x.map(cella).join(';')).join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${nome}.csv"`, 'Cache-Control': 'no-store' } });
}
