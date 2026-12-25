import Link from 'next/link';
import { riapriRicerca, salvaRicerca, salvaTurno } from '@/app/azioni';
import Aggiorna from '@/componenti/Aggiorna';
import InAttesa from '@/componenti/InAttesa';
import Modulo from '@/componenti/Modulo';
import SceltaTurno from '@/componenti/SceltaTurno';
import Testata from '@/componenti/Testata';
import { eFuori } from '@/lib/squadre';
import { nomeCodice, nomeMotivo } from '@/lib/esito';
import { chiusura, inAttesa, presenti, squadreAttive } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, dataOra, oreTra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Gestione({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const chiusa = r.stato === 'chiusa';
  const [attesa, qui, attive, c] = await Promise.all([chiusa ? [] : inAttesa(r.prova), presenti(r.id), squadreAttive(r.id), chiusura(r.id)]);
  const inBattuta = attive.filter(eFuori).length;
  const vicine = attesa.filter(p => p.arrivo && turni.some(x => oreTra(x.inizio, p.arrivo!) > -12 && oreTra(x.fine ?? x.inizio, p.arrivo!) < 12)).map(p => p.id);
  const campo = (nome: keyof typeof t, etichetta: string) => <label>{etichetta} <input name={nome} defaultValue={t[nome] ?? ''} /></label>;
  return (<><Testata utente={utente} ricerca={r} attiva="gestione" turno={scelto} /><Aggiorna /><main>
    {chiusa && <div className="scheda avviso"><p>Questa ricerca è chiusa e si può solo consultare.</p>
      {utente.ruolo === 'admin' && <Modulo azione={riapriRicerca}><input type="hidden" name="id" value={r.id} /><button>Riapri ricerca</button></Modulo>}</div>}
    {c.motivo && <section className="scheda"><h2>{chiusa ? 'Esito della ricerca' : 'Esito indicato alla chiusura precedente'}</h2><dl>
      <div><dt>Motivo</dt><dd>{nomeMotivo(c.motivo)}</dd></div>
      {c.motivo === 'ritrovamento' && <><div><dt>Condizioni</dt><dd>{nomeCodice(c.codice)}</dd></div><div><dt>Ritrovata il</dt><dd>{dataOra(c.ritrovata_il)}</dd></div><div><dt>Coordinate</dt><dd>{c.ritrovata_dove ?? 'non disponibili'}</dd></div><div><dt>Ritrovata da</dt><dd>{c.squadra ? `squadra ${c.squadra}` : c.ritrovata_altri}</dd></div></>}</dl>
      {c.note_chiusura && <p className="note-chiusura">{c.note_chiusura}</p>}</section>}
    {attesa.length > 0 && <InAttesa righe={attesa} ricercaId={r.id} vicine={vicine} />}
    <div id="relazione"><Modulo key={`r${chiusa}`} azione={salvaRicerca} className={`scheda ${chiusa ? 'ferma' : ''}`}>
      <h2>Ricerca</h2><input type="hidden" name="id" value={r.id} />
      <div className="campi">
        <label>Numero relazione <input name="numero_relazione" defaultValue={r.numero_relazione ?? ''} className={r.numero_relazione ? '' : 'manca'} /></label>
        <label>Anno <input name="anno_relazione" type="number" min={2000} max={2100} defaultValue={r.anno_relazione ?? Number((r.inizio ?? adesso()).slice(0, 4))} /></label>
        <label className="largo">Località <input name="localita" defaultValue={r.localita ?? ''} /></label>
        <label className="largo">Coordinate della zona, per il meteo (facoltative) <input name="coordinate" defaultValue={r.coordinate ?? ''} placeholder="45.0703, 7.6869 oppure 32T 396600 4991700" /></label>
      </div>
      <p className="nota">Meteo: previsioni automatiche <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0). Non sostituiscono le allerte ufficiali di <a href="https://www.arpa.piemonte.it/temi/meteo" target="_blank" rel="noreferrer">Arpa Piemonte</a>.</p>
      {!chiusa && <button className="primario">Salva</button>}
    </Modulo></div>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}`} />
    <Modulo key={`t${t.id}${chiusa}`} azione={salvaTurno} className={`scheda ${chiusa ? 'ferma' : ''}`}>
      <h2>Turno {turni.indexOf(t) + 1}</h2>
      <input type="hidden" name="id" value={t.id} /><input type="hidden" name="ricerca_id" value={r.id} />
      <div className="campi">
        {campo('turno_tas', 'Turno TAS')}
        <label>Inizio <input type="datetime-local" name="inizio" defaultValue={perInput(t.inizio)} required /></label>
        <label>Fine <input type="datetime-local" name="fine" defaultValue={perInput(t.fine)} /></label>
        {campo('telefono_pca', 'Telefono PCA')}{campo('canale_uhf', 'Canale radio UHF')}{campo('canale_vhf', 'Canale radio VHF')}
        {campo('turno_servizio', 'Turno di servizio')}{campo('funzionario', 'Funzionario di servizio')}{campo('capo_turno', 'Capo turno')}
        <label className="largo">Operatori TAS 2 <input name="operatori_tas2" defaultValue={t.operatori_tas2 ?? ''} /></label>
      </div>
      {!chiusa && <button className="primario">Salva turno</button>}
    </Modulo>
    {!chiusa && <section className="scheda"><h2>Fine turno</h2>
      <p>Risultano presenti {qui.length} soccorritori{inBattuta > 0 && <strong className="oltre"> e {inBattuta} squadre non ancora rientrate</strong>}.</p>
      <p><Link className="bottone" href={`/ricerca/${r.id}/cambio`}>Nuovo turno</Link></p>
      <p><Link className="bottone" href={`/ricerca/${r.id}/chiudi`}>Chiudi ricerca</Link></p></section>}
  </main></>);
}
