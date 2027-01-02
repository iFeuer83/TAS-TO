import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { richiediUtente } from './auth';
import { assegnaAttesa } from './assegna';
import { faiArrivare } from './simulazione';
import { ricerca, turni } from './dati';
import { leggi } from './db';
import { accesso } from './posti';
import { riapribile } from './tempo';
/** Dati comuni alle pagine di una ricerca. Senza indicazioni si apre l'ultimo turno. */
export async function contesto(params: Promise<{ id: string }>, query?: Promise<{ turno?: string }>, ancheAppenaChiusa = false) {
  const utente = await richiediUtente();
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [r, t] = await Promise.all([ricerca(id), turni(id)]);
  // Le ricerche chiuse le consulta solo l'admin: vale per tutte le schede e per l'esportazione.
  if (utente.ruolo !== 'admin' && r?.stato !== 'aperta') {
    const [c] = ancheAppenaChiusa && r ? await leggi<{ chiusa_il: string | null }>('SELECT chiusa_il FROM ricerche WHERE id = ?', [id]) : [];
    if (!riapribile(c?.chiusa_il ?? null)) redirect('/');
  }
  if (!r || !t.length) notFound();
  if (r.prova && r.stato === 'aperta') await faiArrivare();
  if (r.stato === 'aperta') await assegnaAttesa(r.id, r.prova);
  const voluto = Number((await query)?.turno);
  const posti = await accesso(utente, r, t[t.length - 1]);
  // scrive: falso se la ricerca e' chiusa o se questo PC consulta soltanto.
  return { utente, scrive: posti.scrive, /** TAS 2 della postazione di questo PC. */ io: posti.mio && t[t.length - 1][posti.mio], ricerca: r, turni: t, turno: t.find(x => x.id === voluto) ?? t[t.length - 1], scelto: voluto || undefined };
}
