import { contesto } from '@/lib/pagina';
import { segnalazioni, tracce } from '@/lib/tracce';

export const dynamic = 'force-dynamic';

const x = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const ora = (minuto: number) => new Date(minuto * 60000).toISOString().replace('.000', '');

/** Percorsi e segnalazioni in GPX o KML, per il cartografico. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { ricerca: r } = await contesto(params);
  const kml = new URL(req.url).searchParams.get('formato') === 'kml';
  const [percorsi, punti] = await Promise.all([tracce(r.id), segnalazioni(r.id)]);
  const veri = punti.filter(p => p.lat !== null);
  const nome = (p: typeof veri[number]) => x(`${p.tipo} ${p.quando.slice(11)} ${p.squadra ?? p.nominativo}`);
  const corpo = kml
    ? `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(r.comune)}</name>\n${
      veri.map(p => `<Placemark><name>${nome(p)}</name><description>${x(p.testo ?? '')}</description><Point><coordinates>${p.lon},${p.lat}</coordinates></Point></Placemark>`).join('\n')}\n${
      percorsi.map(t => `<Placemark><name>${x(t.nome)}</name><MultiGeometry>${t.tratti.filter(s => s.length > 1).map(s => `<LineString><tessellate>1</tessellate><coordinates>${s.map(([a, b]) => `${b},${a}`).join(' ')}</coordinates></LineString>`).join('')}</MultiGeometry></Placemark>`).join('\n')}\n</Document></kml>`
    : `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Gestionale TAS-TO" xmlns="http://www.topografix.com/GPX/1/1">\n${
      veri.map(p => `<wpt lat="${p.lat}" lon="${p.lon}"><name>${nome(p)}</name><desc>${x(p.testo ?? '')}</desc></wpt>`).join('\n')}\n${
      percorsi.map(t => `<trk><name>${x(t.nome)}</name>${t.tratti.map(s => `<trkseg>${s.map(([a, b, m]) => `<trkpt lat="${a}" lon="${b}"><time>${ora(m)}</time></trkpt>`).join('')}</trkseg>`).join('')}</trk>`).join('\n')}\n</gpx>`;
  return new Response(corpo, { headers: { 'content-type': kml ? 'application/vnd.google-earth.kml+xml' : 'application/gpx+xml', 'content-disposition': `attachment; filename="tracce-ricerca-${r.id}.${kml ? 'kml' : 'gpx'}"` } });
}
