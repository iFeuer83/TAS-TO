import Link from 'next/link';
import { salvaRicerca, salvaRiferimenti, salvaTurno } from '@/app/azioni';
import Aggiorna from '@/componenti/Aggiorna';
import InAttesa from '@/componenti/InAttesa';
import CampoCoordinate from '@/componenti/Coordinate';
import Esiti from '@/componenti/Esiti';
import Mappa from '@/componenti/Mappa';
import { RIFERIMENTI, riferimenti } from '@/lib/riferimenti';
import { leggiCoordinate } from '@/lib/coordinate';
import Global from '@/componenti/Global';
import { daGlobal } from '@/lib/global';
import Modulo from '@/componenti/Modulo';
import OperatoriTas from '@/componenti/OperatoriTas';
import TelefonoPca from '@/componenti/TelefonoPca';
import Riapri from '@/componenti/Riapri';
import SceltaTurno from '@/componenti/SceltaTurno';
import TurnoTas from '@/componenti/TurnoTas';
import Testata from '@/componenti/Testata';
import { eFuori } from '@/lib/squadre';
import { chiusure, inAttesa, operatoriTas, presenti, telefoniPca, squadreAttive } from '@/lib/dati';
import { CANALI_VHF, TURNI_TAS, VHF_PRINCIPALI } from '@/lib/esito';
import { contesto } from '@/lib/pagina';
import { adesso, oreTra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function Gestione({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, scrive, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const chiusa = r.stato === 'chiusa', fermo = !scrive;
  const [attesa, qui, attive, c, operatori, telefoni, global] = await Promise.all([fermo ? [] : inAttesa(r.prova), presenti(r.id), squadreAttive(r.id), chiusure(r.id), operatoriTas(), telefoniPca(), daGlobal(r.id)]);
  const punti = riferimenti(r);
  // Da dove viene ciascun punto: si confronta il campo con quello letto da Global Mapper.
  const origine = (k: 'upn' | 'pua' | 'ucl') => {
    const qui = leggiCoordinate(r[k]), la = global?.disegni.find(d => d.tipo === 'punto' && (d.nome === 'PCA' ? 'UCL' : d.nome) === k.toUpperCase())?.punti[0];
    if (!qui) return { tipo: 'manca', testo: 'Punto mancante: da inserire' };
    if (!la) return { tipo: 'mano', testo: 'Inserito a mano' };
    return Math.hypot((la[0] - qui.lat) * 111132, (la[1] - qui.lon) * 111320 * Math.cos(qui.lat * Math.PI / 180)) < 2
      ? { tipo: 'global', testo: 'Estratto da Global Mapper' } : { tipo: 'diverso', testo: 'Inserito a mano: diverso da Global Mapper' };
  };
  const inBattuta = attive.filter(eFuori).length;
  const vicine = attesa.filter(p => p.arrivo && turni.some(x => oreTra(x.inizio, p.arrivo!) > -12 && oreTra(x.fine ?? x.inizio, p.arrivo!) < 12)).map(p => p.id);
  const campo = (nome: keyof typeof t, etichetta: string) => <label>{etichetta} <input name={nome} defaultValue={t[nome] ?? ''} /></label>;
  return (<><Testata utente={utente} ricerca={r} attiva="gestione" turno={scelto} /><Aggiorna /><main>
    {chiusa && <div className="scheda avviso"><p>Questa ricerca è chiusa e si può solo consultare.</p>
      {utente.ruolo === 'admin' && <Riapri id={r.id} nome={r.comune} />}</div>}
    <Esiti chiusure={c} />
    {attesa.length > 0 && <InAttesa righe={attesa} ricercaId={r.id} vicine={vicine} />}
    <div id="relazione"><Modulo key={`r${fermo}`} azione={salvaRicerca} className={`scheda ${fermo ? 'ferma' : ''}`}>
      <h2>Ricerca</h2><input type="hidden" name="id" value={r.id} />
      <div className="campi">
        <label>Numero relazione <input name="numero_relazione" defaultValue={r.numero_relazione ?? ''} className={r.numero_relazione ? '' : 'manca'} /></label>
        <label>Anno <input name="anno_relazione" type="number" min={2000} max={2100} defaultValue={r.anno_relazione ?? Number((r.inizio ?? adesso()).slice(0, 4))} /></label>
        <label className="largo">Località (facoltativa) <input name="localita" defaultValue={r.localita ?? ''} /></label>
      </div>
      <p className="nota">Meteo: previsioni automatiche <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (CC BY 4.0). Non sostituiscono le allerte ufficiali di <a href="https://www.arpa.piemonte.it/temi/meteo" target="_blank" rel="noreferrer">Arpa Piemonte</a>.</p>
      {!fermo && <button className="primario">Salva</button>}
    </Modulo></div>
    <div id="punti"><Modulo key={`p${fermo}${r.upn}${r.pua}${r.ucl}`} azione={salvaRiferimenti} className={`scheda ${fermo ? 'ferma' : ''}`}>
      <h2>Punti sulla mappa: UPN, PUA e UCL</h2><input type="hidden" name="id" value={r.id} />
      <p className="nota">Della persona cercata serve almeno uno tra UPN e PUA, meglio entrambi.</p>
      {!r.upn && !r.pua && <p className="avviso">UPN e PUA non ancora inseriti.</p>}
      <div className="due-punti">{RIFERIMENTI.map(([k, sigla, nome]) => { const o = origine(k); return <div key={k}><CampoCoordinate compatto nome={k} titolo={sigla === 'UCL' ? nome : `${sigla} · ${nome}`} valore={r[k]} /><p className={`origine ${o.tipo}`}>{o.testo}</p></div>; })}</div>
      {!fermo && <button className="primario">Salva punti</button>}
    </Modulo>
    </div>
    <section className="scheda"><h2>Mappa e zone di Global Mapper</h2>
      {!fermo && <p className="info-cartografo solo-schermo">ℹ️ Sezione da utilizzare e completare dal <strong>PC del cartografo</strong>, quello con Global Mapper.</p>}
      <Global ricerca={r.id} aperta={!fermo} dati={global} />
      {(punti.length > 0 || global) && <Mappa key={`${punti.map(p => `${p.sigla}${p.lat}${p.lon}`).join()}${global ? 'g' : ''}`} bassa punti={[]} segni={[]} percorsi={[]} riferimenti={punti} disegni={global?.disegni} centro={null} />}
    </section>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}`} />
    <Modulo key={`t${t.id}${fermo}`} azione={salvaTurno} className={`scheda ${fermo ? 'ferma' : ''}`}>
      <h2>Turno {turni.indexOf(t) + 1}</h2>
      <input type="hidden" name="id" value={t.id} /><input type="hidden" name="ricerca_id" value={r.id} />
      <div className="campi">
        <TurnoTas valore={t.turno_tas} />
        <label>Inizio <input type="datetime-local" name="inizio" defaultValue={perInput(t.inizio)} required /></label>
        <label>Fine <input type="datetime-local" name="fine" defaultValue={perInput(t.fine)} /></label>
        <TelefonoPca valore={t.telefono_pca} telefoni={telefoni} />{campo('canale_uhf', 'Canale radio UHF')}
        <label>Canale radio VHF <select name="canale_vhf" defaultValue={t.canale_vhf ?? ''}><option value="">Nessuno</option>
          <optgroup label="Principali">{VHF_PRINCIPALI.map(n => <option key={n}>{n}</option>)}</optgroup>
          <optgroup label="Altri canali">{Array.from({ length: CANALI_VHF }, (_, i) => i + 1).filter(n => !VHF_PRINCIPALI.includes(n)).map(n => <option key={n}>{n}</option>)}</optgroup></select></label>
        <div title="Si può scegliere più di un turno"><span className="etichetta-campo">Turno di servizio</span><div className="scelta compatta">{TURNI_TAS.map(x => <label key={x}><input type="checkbox" name="turno_servizio" value={x} defaultChecked={(t.turno_servizio ?? '').split(', ').includes(x)} /> {x}</label>)}</div></div>
        {campo('funzionario', 'Funzionario di servizio')}{campo('capo_turno', 'Capo turno')}
        <OperatoriTas key={`${t.operatori_tas2}${t.op_gestionale}${t.op_global}`} valore={t.operatori_tas2} posti={{ op_gestionale: t.op_gestionale, op_global: t.op_global }} elenco={operatori.map(o => o.nome)} admin={utente.ruolo === 'admin'} />
      </div>
      {!fermo && <button className="primario">Salva turno</button>}
    </Modulo>
    {!fermo && <section className="scheda"><h2>Fine turno</h2>
      <p>Risultano presenti {qui.length} soccorritori{inBattuta > 0 && <strong className="oltre"> e {inBattuta} squadre non ancora rientrate</strong>}.</p>
      <p><Link className="bottone" href={`/ricerca/${r.id}/cambio`}>Nuovo turno</Link></p>
      <p><Link className="bottone" href={`/ricerca/${r.id}/chiudi`}>Chiudi ricerca</Link></p></section>}
  </main></>);
}
