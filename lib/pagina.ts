import 'server-only';
import { notFound } from 'next/navigation';
import { richiediUtente } from './auth';
import { ricerca, turni } from './dati';
/** Dati comuni alle pagine di una ricerca. Senza indicazioni si apre l'ultimo turno. */
export async function contesto(params: Promise<{ id: string }>, query?: Promise<{ turno?: string }>) {
  const utente = await richiediUtente();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [r, t] = await Promise.all([ricerca(id), turni(id)]);
  if (!r || !t.length) notFound();
  const voluto = Number((await query)?.turno);
  return { utente, ricerca: r, turni: t, turno: t.find(x => x.id === voluto) ?? t[t.length - 1], scelto: voluto || undefined };
}
