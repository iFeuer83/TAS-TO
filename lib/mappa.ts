import 'server-only';
import { squadreAttive, type Ricerca } from './dati';
import { daGlobal } from './global';
import { luogo } from './luogo';
import { localizzazione, posizioni } from './posizioni';
import { riferimenti } from './riferimenti';
import { nomeSquadra } from './squadre';
import { segnalazioni, tracce } from './tracce';

/** Tutto cio' che va sulla mappa grande: Posizioni e stampa. Senza localizzazione restano zone e punti fissi. */
export async function datiMappa(r: Ricerca) {
  const attiva = await localizzazione();
  const [pos, attive, segnalate, percorsi, global] = await Promise.all([attiva ? posizioni(r.id) : null, squadreAttive(r.id), attiva ? segnalazioni(r.id) : [], attiva ? tracce(r.id) : [], daGlobal(r.id)]);
  const squadra = new Map(attive.flatMap(s => s.componenti.map(c => [c.presenza_id, nomeSquadra(s)] as const)));
  const p = luogo(r);
  return {
    collegati: pos?.collegati ?? [], sconosciuti: pos?.sconosciuti ?? [], senza: pos?.senza ?? [], squadra, segnalate, percorsi, global,
    mappa: {
      disegni: global?.disegni, riferimenti: riferimenti(r), centro: p ? [p.lat, p.lon] as [number, number] : null,
      punti: (pos?.collegati ?? []).filter(c => c.lat !== null).map(c => ({ id: c.id, nome: c.nominativo, squadra: squadra.get(c.id) ?? 'senza squadra', lat: c.lat!, lon: c.lon!, vecchia: !c.inDiretta || c.minuti! > 15 })),
      segni: segnalate.filter(s => s.lat !== null).map(s => ({ id: s.id, tipo: s.tipo, titolo: `${s.tipo} ${s.quando.slice(11)} · ${s.squadra ?? s.nominativo}`, lat: s.lat!, lon: s.lon! })),
      percorsi: percorsi.map(t => ({ ...t, nome: `${t.nome} · ${squadra.get(t.id) ?? 'senza squadra'}` }))
    }
  };
}
