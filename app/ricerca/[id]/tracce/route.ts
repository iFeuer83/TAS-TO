import { contesto } from '@/lib/pagina';
import { segnalazioni, tracce } from '@/lib/tracce';

export const dynamic = 'force-dynamic';

const x = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ora = (minuto: number) => new Date(minuto * 60000).toISOString().replace('.000', '');

const scarica = (kml: boolean, nome: string, corpo: string) => new Response(corpo, { headers: { 'content-type': kml ? 'application/vnd.google-earth.kml+xml' : 'application/gpx+xml', 'content-disposition': `attachment; filename="${nome}.${kml ? 'kml' : 'gpx'}"` } });

/** Percorsi e segnalazioni in GPX o KML, per il cartografico. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ricerca: r } = await contesto(params);
  const q = new URL(req.url).searchParams, kml = q.get('formato') === 'kml';
  // Solo il punto di una segnalazione (o tutti i reperti e punti con ?punto=tutti).
  const quale = q.get('punto');
  if (quale) {
    const scelti = (await segnalazioni(r.id)).filter(p => p.lat !== null && (quale === 'tutti' ? p.tipo !== 'SOS' : p.id === Number(quale)));
    if (!scelti.length) return new Response('Punto non trovato', { status: 404 });
    const titolo = (p: typeof scelti[number]) => x(`${p.tipo} ${p.quando.slice(11)} ${p.squadra ?? p.nominativo}`);
    const file = quale === 'tutti' ? 'reperti-e-punti' : `${scelti[0].tipo}-${scelti[0].quando.slice(11)}`.replace(/[^A-Za-z0-9]+/g, '-');
    return scarica(kml, file, kml
      ? `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>${scelti.map(p => `<Placemark><name>${titolo(p)}</name><description>${x(p.testo ?? '')}</description><Point><coordinates>${p.lon},${p.lat}</coordinates></Point></Placemark>`).join('')}</Document></kml>`
      : `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Gestionale TAS-TO" xmlns="http://www.topografix.com/GPX/1/1">${scelti.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${titolo(p)}</name><desc>${x(p.testo ?? '')}</desc></wpt>`).join('')}</gpx>`);
  }
  // Un file per soccorritore: il suo percorso e le sue segnalazioni.
  const percorsi = (await tracce(r.id)).filter(t => t.id === q.get('persona'));
  if (!percorsi.length) return new Response('Percorso non trovato', { status: 404 });
  const punti = (await segnalazioni(r.id)).filter(p => p.presenza_id === q.get('persona'));
  const veri = punti.filter(p => p.lat !== null);
  const nome = (p: typeof veri[number]) => x(`${p.tipo} ${p.quando.slice(11)} ${p.squadra ?? p.nominativo}`);
  const corpo = kml
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(`${percorsi[0].nome} - ${r.comune}`)}</name>\n${
      veri.map(p => `<Placemark><name>${nome(p)}</name><description>${x(p.testo ?? '')}</description><Point><coordinates>${p.lon},${p.lat}</coordinates></Point></Placemark>`).join('\n')}\n${
      percorsi.map(t => `<Placemark><name>${x(t.nome)}</name><MultiGeometry>${t.tratti.filter(s => s.length > 1).map(s => `<LineString><tessellate>1</tessellate><coordinates>${s.map(([a, b]) => `${b},${a}`).join(' ')}</coordinates></LineString>`).join('')}</MultiGeometry></Placemark>`).join('\n')}\n</Document></kml>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Gestionale TAS-TO" xmlns="http://www.topografix.com/GPX/1/1">\n${
      veri.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${nome(p)}</name><desc>${x(p.testo ?? '')}</desc></wpt>`).join('\n')}\n${
      percorsi.map(t => `<trk><name>${x(t.nome)}</name>${t.tratti.map(s => `<trkseg>${s.map(([a, b, m]) => `<trkpt lat="${a}" lon="${b}"><time>${ora(m)}</time></trkpt>`).join('')}</trkseg>`).join('')}</trk>`).join('\n')}\n</gpx>`;
  return scarica(kml, `traccia-${percorsi[0].nome.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '_')}`, corpo);
}
