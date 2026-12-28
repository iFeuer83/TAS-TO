import { gestisci, type Messaggio } from '@/lib/botPosizioni';
import { localizzazione, segreto } from '@/lib/posizioni';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (req.headers.get('x-telegram-bot-api-secret-token') !== segreto()) return new Response(null, { status: 401 });
  if (await localizzazione()) {
    const a = await req.json() as { message?: Messaggio; edited_message?: Messaggio };
    const m = a.message ?? a.edited_message;
    if (m) await gestisci(m, !a.message);
  }
  return new Response('ok');
}
