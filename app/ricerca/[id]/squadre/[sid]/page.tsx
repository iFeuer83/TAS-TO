import { notFound } from 'next/navigation';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { squadra } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { MAX_COMPONENTI, nomeGps, nomeSquadra, TAPPE } from '@/lib/squadre';
import { REPARTO } from '@/lib/esito';
import { dataOra, oraBreve } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function ModuloSquadra({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { utente, ricerca: r, turni } = await contesto(params);
  const s = await squadra(Number((await params).sid) || 0, r.id);
  if (!s) notFound();
  const t = turni.find(x => x.id === s.turno_id) ?? turni[0], c = s.componenti, giorno = s.uscita ?? t.inizio;
  const conta = (k: 'gps' | 'radio') => c.filter(x => x[k]).length;
  return (<><Testata utente={utente} ricerca={r} attiva="squadre" /><main>
    <p className="solo-schermo"><Stampa /> <a className="bottone" href={`/ricerca/${r.id}/squadre?turno=${s.turno_id}`}>Torna alle squadre</a></p>
    <article className="modulo">
      <div className="capo"><p>DIPARTIMENTO DEI VIGILI DEL FUOCO DEL SOCCORSO PUBBLICO E DELLA DIFESA CIVILE<br />DIREZIONE CENTRALE PER L&apos;EMERGENZA, IL SOCCORSO TECNICO E L&apos;ANTINCENDIO BOSCHIVO<br />{REPARTO.toUpperCase()}</p><img src="/logo.png" alt="" width={64} height={64} /></div>
      <h1>COMPOSIZIONE SQUADRE</h1>
      <table><tbody>
        <tr><th>LOCALITÀ</th><td colSpan={5}>{r.localita ? `${r.localita}, ` : ''}{r.comune}</td></tr>
        <tr><th>SIGLA SQUADRA</th><td colSpan={2} className="grande">{nomeSquadra(s)}</td><th>MISSION ASSEGNATA</th><td colSpan={2} className="grande">{s.missione}</td></tr>
        <tr><th>RECAPITI PCA</th><td>UHF {t.canale_uhf}</td><td>VHF {t.canale_vhf}</td><th>TELEFONO PCA</th><td colSpan={2}>{t.telefono_pca}</td></tr>
        <tr><th>TEAM LEADER</th><td colSpan={2}>{c[0]?.nominativo}</td><th>ENTE AMMINISTRAZIONE</th><td colSpan={2}>{c[0]?.ente}</td></tr>
        <tr><th>ID. RADIO TEAM LEADER</th><td colSpan={2}>{c[0]?.radio}</td><th>TOTALI</th><td>GPS {conta('gps')}</td><td>Radio {conta('radio')}</td></tr>
      </tbody></table>
      <h2>COMPONENTI SQUADRA</h2>
      <table className="righe"><thead><tr><th>N°</th><th>COGNOME NOME (GRADO)</th><th>ENTE / AMM.</th><th>SPECIALIZZAZIONE</th><th>CELLULARE</th><th>GPS</th><th>ID. RADIO</th></tr></thead>
        <tbody>{Array.from({ length: MAX_COMPONENTI }, (_, i) => c[i]).map((x, i) => <tr key={i}><td>{i + 1}</td><td>{x && `${x.nominativo}${x.grado ? ` (${x.grado})` : ''}`}</td><td>{x?.ente}</td><td>{x?.specializzazione}</td><td>{x?.cellulare}</td><td>{x && nomeGps(x.gps)}</td><td>{x?.radio}</td></tr>)}</tbody></table>
      <h2>ORARI <span>DATA {s.uscita ? dataOra(s.uscita).slice(0, 10) : ''}</span></h2>
      <table className="orari"><thead><tr>{TAPPE.map(([k, n]) => <th key={k}>{n.toUpperCase()}</th>)}</tr></thead><tbody><tr>{TAPPE.map(([k]) => <td key={k}>{oraBreve(s[k], giorno)}</td>)}</tr></tbody></table>
      <h2>ESITO</h2>
      <p className="caselle"><span>{s.esito === 'battuta' ? '☒' : '☐'} BATTUTA</span><span>{s.esito === 'non battuta' ? '☒' : '☐'} NON BATTUTA</span></p>
      <div className="note"><b>NOTE</b> {s.note}</div>
      <div className="firme"><p>Firma responsabile squadra<small>(compilazione e rientro squadra)</small></p><p>Firma responsabile PCA<small>(per presa visione)</small></p></div>
    </article></main></>);
}
