import { csv } from '@/lib/csv';
import { cronologico } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { dataOra } from '@/lib/tempo';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ricerca: r } = await contesto(params);
  return csv(`cronologico_${r.id}`, ['DATA', 'ORA', 'CHI', 'COME', 'INFORMAZIONI - EVENTO', 'COORDINATE 1', 'COORDINATE 2'], (await cronologico(r.id)).map(e => [dataOra(e.quando).slice(0, 10), e.quando.slice(11), e.chi, e.come, (e.annullata ? '[ANNULLATO] ' : '') + e.evento, e.coordinate1, e.coordinate2]));
}
