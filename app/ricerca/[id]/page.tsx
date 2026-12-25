import Link from 'next/link';
import { chiudiRicerca, riapriRicerca, salvaRicerca, salvaTurno } from '@/app/azioni';
import Aggiorna from '@/componenti/Aggiorna';
import InAttesa from '@/componenti/InAttesa';
import Modulo from '@/componenti/Modulo';
import SceltaTurno from '@/componenti/SceltaTurno';
import Testata from '@/componenti/Testata';
import { eFuori } from '@/lib/squadre';
import { inAttesa, presenti, squadreAttive } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, oreTra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Gestione({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const chiusa = r.stato === 'chiusa';
  const [attesa, qui, attive] = await Promise.all([chiusa ? [] : inAttesa(r), presenti(r.id), squadreAttive(r.id)]);
  const inBattuta = attive.filter(eFuori).length;
  const vicine = attesa.filter(p => p.arrivo && turni.some(x => oreTra(x.inizio, p.arrivo!) > -12 && oreTra(x.fine ?? x.inizio, p.arrivo!) < 12)).map(p => p.id);
  const campo = (nome: keyof typeof t, etichetta: string) => <label>{etichetta} <input name={nome} defaultValue={t[nome] ?? ''} /></label>;
  return (<><Testata utente={utente} ricerca={r} attiva="gestione" turno={scelto} /><Aggiorna /><main>
    {chiusa && <div className="scheda avviso"><p>Questa ricerca è chiusa e si può solo consultare.</p>
      {utente.ruolo === 'admin' && <Modulo azione={riapriRicerca}><input type="hidden" name="id" value={r.id} /><button>Riapri ricerca</button></Modulo>}</div>}
    {attesa.length > 0 && <InAttesa righe={attesa} ricercaId={r.id} vicine={vicine} />}
    <div id="relazione"><Modulo key={`r${chiusa}`} azione={salvaRicerca} className={`scheda ${chiusa ? 'ferma' : ''}`}>
      <h2>Ricerca</h2><input type="hidden" name="id" value={r.id} />
      <div className="campi">
        <label>Numero relazione <input name="numero_relazione" defaultValue={r.numero_relazione ?? ''} className={r.numero_relazione ? '' : 'manca'} /></label>
        <label>Anno <input name="anno_relazione" type="number" min={2000} max={2100} defaultValue={r.anno_relazione ?? Number((r.inizio ?? adesso()).slice(0, 4))} /></label>
        <label className="largo">Località <input name="localita" defaultValue={r.localita ?? ''} /></label>
        <label className="largo">Coordinate della zona, per il meteo (facoltative) <input name="coordinate" defaultValue={r.coordinate ?? ''} placeholder="45.0703, 7.6869" /></label>
      </div>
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
      <Modulo azione={chiudiRicerca} conferma={qui.length ? `Attenzione: ${qui.length} soccorritori risultano ancora presenti${inBattuta ? ` e ${inBattuta} squadre non sono rientrate` : ''}. Chiudere comunque la ricerca?` : 'Chiudere la ricerca?'}>
        <input type="hidden" name="id" value={r.id} /><button>Chiudi ricerca</button></Modulo></section>}
  </main></>);
}
