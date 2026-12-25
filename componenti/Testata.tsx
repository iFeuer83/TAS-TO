import Link from 'next/link';
import { esci } from '@/app/azioni';
import type { Utente } from '@/lib/auth';
import type { Ricerca } from '@/lib/dati';

export default function Testata({ utente, ricerca, attiva, turno }: { utente: Utente; ricerca?: Ricerca; attiva?: string; turno?: number }) {
  const q = turno ? `?turno=${turno}` : '';
  return (
    <header className="testata solo-schermo">
      <div className="riga">
        <Link href="/" className="marchio"><img src="/logo.png" alt="" width={52} height={52} /><span>Gestionale TAS-TO<small>Comando Vigili del Fuoco Torino</small><small>© by F.R.</small></span></Link>
        {ricerca && <span className="titolo">{ricerca.comune}{ricerca.localita && `, ${ricerca.localita}`}{ricerca.stato === 'chiusa' && ' (chiusa)'}</span>}
        {ricerca && <Link href={`/ricerca/${ricerca.id}${q}#relazione`} className="relazione"><i className={`led ${ricerca.numero_relazione ? 'verde' : 'manca'}`} />
          {ricerca.numero_relazione ? `Relazione ${ricerca.numero_relazione}/${ricerca.anno_relazione}` : 'N. relazione mancante'}</Link>}
        <span className="utente">{utente.nome}{utente.ruolo === 'admin' && <Link href="/utenti">Utenti</Link>}
          <form action={esci}><button className="testo">Esci</button></form></span>
      </div>
      {ricerca && <nav>
        <Link href={`/ricerca/${ricerca.id}${q}`} aria-current={attiva === 'gestione' ? 'page' : undefined}>Gestione ricerca</Link>
        <Link href={`/ricerca/${ricerca.id}/elenco${q}`} aria-current={attiva === 'elenco' ? 'page' : undefined}>Elenco soccorritori</Link>
        <Link href={`/ricerca/${ricerca.id}/squadre${q}`} aria-current={attiva === 'squadre' ? 'page' : undefined}>Composizione squadre</Link>
        <Link href={`/ricerca/${ricerca.id}/riepilogo${q}`} aria-current={attiva === 'riepilogo' ? 'page' : undefined}>Riepilogo squadre</Link>
        {['Riepilogo turno'].map(x => <span key={x} title="In arrivo nella prossima versione">{x}</span>)}
      </nav>}
    </header>);
}
