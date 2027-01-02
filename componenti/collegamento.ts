'use client';
import { inviaGlobal, vivoGlobal } from '@/app/global';
import { leggiGmp } from '@/lib/gmp';

/* Collegamento con la cartella di Global Mapper. Vive nel modulo, non nella pagina:
   continua anche passando da una scheda all'altra del gestionale. */
type Cartella = any; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Stato = { ricerca: number | null; cartella: string; attivo: boolean; messaggio: string };
let stato: Stato = { ricerca: null, cartella: '', attivo: false, messaggio: '' };
let maniglia: Cartella = null, giro: ReturnType<typeof setInterval> | undefined, ultimo = '', occupato = false, ripreso = false;
const chi = new Set<() => void>();
export const iscrivi = (f: () => void) => { chi.add(f); return () => { chi.delete(f); }; };
export const leggiStato = () => stato;
const cambia = (x: Partial<Stato>) => { stato = { ...stato, ...x }; chi.forEach(f => f()); };

/* La cartella scelta si ricorda nel browser, per ritrovarla dopo una ricarica. */
function deposito<T>(modo: IDBTransactionMode, fa: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((ok, no) => {
    const a = indexedDB.open('tasto-global', 1);
    a.onupgradeneeded = () => a.result.createObjectStore('c');
    a.onerror = () => no(a.error);
    a.onsuccess = () => { const r = fa(a.result.transaction('c', modo).objectStore('c')); r.onsuccess = () => { ok(r.result as T); a.result.close(); }; r.onerror = () => no(r.error); };
  });
}

async function pacchetti(c: Cartella, livello = 0, trovati: File[] = []) {
  for await (const v of c.values()) {
    if (v.kind === 'file' && /\.gmp$/i.test(v.name)) trovati.push(await v.getFile());
    else if (v.kind === 'directory' && livello < 3) await pacchetti(v, livello + 1, trovati);
  }
  return trovati;
}

async function controlla() {
  if (occupato || !maniglia || !stato.ricerca) return;
  occupato = true;
  try {
    const file = (await pacchetti(maniglia)).sort((a, b) => b.lastModified - a.lastModified).slice(0, 5);
    if (!file.length) return cambia({ messaggio: 'Nella cartella non ci sono file .gmp.' });
    const firma = `${file[0].name}|${file[0].lastModified}|${file[0].size}`;
    if (firma === ultimo) {
      const r = await vivoGlobal(stato.ricerca);
      if (r.fine) return await scollega();
      if (r.errore) return cambia({ messaggio: r.errore });
      if (r.manca) ultimo = '';
      return;
    }
    // Il piu' recente che contiene disegni (un pacchetto di sola cartografia non ne ha).
    for (const f of file) {
      if (f.size > 60e6) continue;
      const { disegni, incerti, datum, sistema } = leggiGmp(await f.arrayBuffer());
      if (datum) return cambia({ messaggio: `${f.name} usa il datum ${datum}, che non so ancora convertire: zone NON aggiornate, per non mostrarle spostate.` });
      if (!disegni.length) continue;
      const r = await inviaGlobal(stato.ricerca, f.name, new Date(f.lastModified).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).slice(0, 16), disegni, sistema);
      if (r.fine) return await scollega();
      if (r.errore) return cambia({ messaggio: r.errore });
      ultimo = firma;
      const conta = (t: string) => disegni.filter(d => d.tipo === t).length;
      return cambia({ messaggio: `Letto ${f.name}: zone ${conta('zona')}, linee ${conta('linea')}, punti ${conta('punto')}.${incerti.length ? ` DA CONTROLLARE su Global: ${incerti.join(', ')}.` : ''}` });
    }
    cambia({ messaggio: 'Nessuna zona, linea o punto trovato nei file .gmp.' });
  } catch {
    cambia({ messaggio: 'Lettura non riuscita, riprovo tra poco.' });
  } finally { occupato = false; }
}

function avvia() {
  ultimo = '';
  clearInterval(giro);
  giro = setInterval(controlla, 20000);
  cambia({ attivo: true, messaggio: 'Leggo la cartella…' });
  controlla();
}

export async function collega(ricerca: number) {
  const scegli = (window as Cartella).showDirectoryPicker;
  if (!scegli) return cambia({ messaggio: 'Per collegare Global serve Chrome o Edge su computer.' });
  try { maniglia = await scegli.call(window, { id: 'global', mode: 'read' }); } catch { return; }
  cambia({ ricerca, cartella: maniglia.name });
  await deposito('readwrite', s => s.put({ maniglia, ricerca }, 'link')).catch(() => {});
  avvia();
}

/** Dopo una ricarica il browser puo' chiedere di confermare l'accesso: serve un tocco. */
export async function riattiva() {
  if (maniglia && await maniglia.requestPermission({ mode: 'read' }) === 'granted') avvia();
}

export async function scollega() {
  clearInterval(giro);
  maniglia = null;
  cambia({ ricerca: null, cartella: '', attivo: false, messaggio: '' });
  await deposito('readwrite', s => s.delete('link')).catch(() => {});
}

export async function riprendi() {
  if (ripreso) return;
  ripreso = true;
  const x = await deposito<{ maniglia: Cartella; ricerca: number } | undefined>('readonly', s => s.get('link')).catch(() => undefined);
  if (!x || maniglia) return;
  maniglia = x.maniglia;
  cambia({ ricerca: x.ricerca, cartella: maniglia.name });
  if (await maniglia.queryPermission({ mode: 'read' }) === 'granted') avvia();
}
