import { leggi } from '@/lib/db';
import { contesto } from '@/lib/pagina';
import { bot } from '@/lib/telegram';

export const dynamic = 'force-dynamic';

/** La foto resta su Telegram: il gestionale la richiede al momento, senza esporre il codice del bot. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; sid: string }> }) {
  const { ricerca: r } = await contesto(params);
  const [s] = await leggi<{ foto: string | null }>('SELECT foto FROM segnalazioni WHERE id = ? AND ricerca_id = ?', [Number((await params).sid), r.id]);
  const file = s?.foto?.split(' ')[Number(new URL(req.url).searchParams.get('n')) || 0];
  if (!file) return new Response(null, { status: 404 });
  const f = await bot<{ file_path: string }>('getFile', { file_id: file }, 'TELEGRAM_LOCATOR_TOKEN');
  if (!f.ok) return new Response(null, { status: 502 });
  const x = await fetch(`https://api.telegram.org/file/bot${process.env.TELEGRAM_LOCATOR_TOKEN?.trim()}/${f.result.file_path}`, { cache: 'no-store' });
  return x.ok ? new Response(x.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600' } }) : new Response(null, { status: 502 });
}
