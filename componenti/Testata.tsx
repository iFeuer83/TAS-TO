import Link from 'next/link';
import { leggi } from '@/lib/db';
import { luogo } from '@/lib/luogo';
import Icona from './Icona';
import { GlobalInTestata } from './Global';
import { localizzazione } from '@/lib/posizioni';
import Allarme, { type Sos } from './Allarme';
import { daInviare } from '@/lib/telegram';
import { AvvisiMeteo, MeteoTestata } from './Meteo';
import { esci } from '@/app/azioni';
import ChiCompila from './ChiCompila';
import { operatoriTas, turni } from '@/lib/dati';
import { nomiTurno } from '@/lib/postazioni';
import type { Utente } from '@/lib/auth';
import type { Ricerca } from '@/lib/dati';

export default async function Testata({ utente, ricerca, attiva, turno }: { utente: Utente; ricerca?: Ricerca; attiva?: string; turno?: number }) {
  const p = ricerca?.stato === 'aperta' ? luogo(ricerca) : null;
  const fuori = p ? (await leggi<{ n: number }>('SELECT COUNT(*) n FROM squadre WHERE ricerca_id = ? AND uscita IS NOT NULL AND rientro IS NULL', [ricerca!.id]))[0].n : 0;
  const arrivi = ricerca?.prova ? (await leggi<{ n: number }>('SELECT COUNT(*) n FROM arrivi_prova WHERE simulazione_id = ?', [ricerca.prova]))[0].n : 0;
  const richiamo = ricerca && attiva !== 'telegram' ? await daInviare(ricerca) : null;
  const conMappa = ricerca ? await localizzazione() : null;
  const sos = await localizzazione() ? await leggi<Sos>("SELECT s.id, s.ricerca_id, s.tipo, s.nominativo, s.squadra, s.quando, s.foto FROM segnalazioni s JOIN ricerche r ON r.id = s.ricerca_id WHERE s.presa_il IS NULL AND r.stato = 'aperta' ORDER BY s.id") : null;
  const aperta = ricerca?.stato === 'aperta', io = utente.compila;
  const [ultimo, tas] = aperta ? await Promise.all([turni(ricerca!.id).then(t => t.at(-1)), operatoriTas()]) : [];
  // Il nome vale se e' stato confermato per il turno in corso e se e' ancora tra i suoi operatori.
  const dichiarato = !!ultimo && !!io?.turni.includes(ultimo.id) && (io.nome ? nomiTurno(ultimo.operatori_tas2).includes(io.nome) : utente.ruolo === 'admin');
  const q = turno ? `?turno=${turno}` : '';
  return (
    <>{sos && <Allarme sos={sos} />}<header className="testata solo-schermo">
      <div className="riga">
        <Link href="/" className="marchio"><img src="/logo.png" alt="" width={52} height={52} /><span>Gestionale TAS-TO<small>Comando Vigili del Fuoco Torino</small><small>© by F.R.</small></span></Link>
        {ricerca && <Link href="/" className="bottone cambia">Tutte le ricerche</Link>}
        {ricerca && <span className="titolo" title={`${ricerca.comune}${ricerca.localita ? `, ${ricerca.localita}` : ''}`}>{ricerca.comune}{ricerca.localita && `, ${ricerca.localita}`}{ricerca.stato === 'chiusa' && ' (chiusa)'}</span>}
        {ricerca && <Link href={`/ricerca/${ricerca.id}${q}#relazione`} className="relazione"><i className={`led ${ricerca.numero_relazione ? 'verde' : 'manca'}`} />
          {ricerca.numero_relazione ? `Relazione ${ricerca.numero_relazione}/${ricerca.anno_relazione}` : 'N. relazione mancante'}</Link>}
        {ricerca?.stato === 'aperta' && !ricerca.upn && !ricerca.pua && <Link href={`/ricerca/${ricerca.id}${q}#punti`} className="relazione"><i className="led manca" />UPN/PUA mancanti</Link>}
        {p && <MeteoTestata luogo={{ lat: p.lat, lon: p.lon }} fuori={fuori} />}
        <span className="utente">{utente.nome}{utente.ruolo === 'admin' && <Link href="/utenti">Impostazioni</Link>}
          <form action={esci}><button className="testo">Esci</button></form></span>
      </div>
      {ricerca && <nav>
        {([['gestione', '', 'mappa', 'Gestione ricerca'], ['elenco', '/elenco', 'gruppo', 'Elenco soccorritori'], ['squadre', '/squadre', 'soccorritore', 'Composizione squadre'], ['riepilogo', '/riepilogo', 'scarpone', 'Riepilogo squadre'], ['turno', '/turno', 'casco', 'Riepilogo turno'], ['cronologico', '/cronologico', 'registro', 'Cronologico'], ['mappa', '/mappa', 'mappa', 'Posizioni'], ['telegram', '/telegram', 'aereo', 'Telegram'], ['stampe', '/stampe', 'stampante', 'Stampe']] as const).filter(([k]) => k !== 'mappa' || conMappa).map(([k, via, disegno, nome]) =>
          <Link key={k} href={`/ricerca/${ricerca.id}${via}${q}`} aria-current={attiva === k ? 'page' : undefined}><Icona di={disegno} lato={24} />{nome}</Link>)}
      </nav>}
    </header>
    {ultimo && <ChiCompila key={ultimo.id} turno={{ id: ultimo.id, ricerca_id: ultimo.ricerca_id, operatori_tas2: ultimo.operatori_tas2, op_gestionale: ultimo.op_gestionale, op_global: ultimo.op_global }} elenco={tas!.map(o => o.nome)} attuale={io?.nome ?? null} dichiarato={dichiarato} admin={utente.ruolo === 'admin'} />}
    <GlobalInTestata />
    {richiamo && <p className="richiamo-telegram solo-schermo"><Link href={`/ricerca/${ricerca!.id}/telegram`}>📨 {richiamo}</Link></p>}
    {!!ricerca?.prova && <p className="prova"><strong>SIMULAZIONE</strong> dati inventati<span className="solo-schermo">{arrivi ? `, ${arrivi} soccorritori ancora in arrivo` : ', sono arrivati tutti'}</span></p>}
    {p && <AvvisiMeteo luogo={{ lat: p.lat, lon: p.lon }} fuori={fuori} />}</>);
}
