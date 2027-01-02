import Link from 'next/link';
import { esci } from '@/app/azioni';
import Aggiorna from '@/componenti/Aggiorna';
import Icona from '@/componenti/Icona';
import Mappa from '@/componenti/Mappa';
import { AvvisiMeteo, MeteoTestata } from '@/componenti/Meteo';
import { richiediLettore } from '@/lib/auth';
import { quadro, ricerchePerQuadro, type SquadraInVista } from '@/lib/quadro';
import { adesso, dataOra, oraBreve } from '@/lib/tempo';
export const dynamic = 'force-dynamic';

function situazione(s: SquadraInVista): [string, string] {
  if (!s.uscita) return ['', 'In preparazione'];
  if (!s.rientro) return ['fuori', 'In attività'];
  return s.esito === 'non battuta' ? ['oltre', 'Rientrata, zona non battuta'] : ['rientrata', s.esito === 'battuta' ? 'Rientrata, zona battuta' : 'Rientrata'];
}

/** Situazione della ricerca senza dati personali e senza alcun comando: pensata per il telefono. */
export default async function Quadro({ searchParams }: { searchParams: Promise<{ ricerca?: string }> }) {
  const utente = await richiediLettore(), lavora = utente.ruolo !== 'visualizzatore';
  const { aperte, chiusa } = await ricerchePerQuadro(lavora);
  const voluta = Number((await searchParams).ricerca), r = aperte.find(x => x.id === voluta) ?? aperte[0];
  const q = r ? await quadro(r) : null, ora = adesso(), fuori = q ? q.squadre.filter(s => s.uscita && !s.rientro).length : 0;
  const elenco = (titolo: string, voci: { nome: string; n: number }[], icone = false) => voci.length > 0 && <section className="scheda"><h2>{titolo}</h2>
    <ul className="quadro-conta">{voci.map(v => <li key={v.nome}><span className="spec">{icone && <Icona di={v.nome} lato={26} />}{v.nome}</span><strong>{v.n}</strong></li>)}</ul></section>;
  return (<><header className="testata"><div className="riga">
    <span className="marchio"><img src="/logo.png" alt="" width={44} height={44} /><span>Quadro della situazione<small>Nucleo TAS, Vigili del Fuoco Torino</small></span></span>
    {q?.luogo && <MeteoTestata luogo={q.luogo} fuori={fuori} />}
    <span className="utente">{lavora ? <Link href="/">Torna al gestionale</Link> : <form action={esci}><button className="testo">Esci</button></form>}</span></div></header>
    <Aggiorna />
    {!!r?.prova && <p className="prova"><strong>SIMULAZIONE</strong> dati inventati</p>}
    {q?.luogo && <AvvisiMeteo luogo={q.luogo} fuori={fuori} />}
    <main className="quadro">
      {aperte.length > 1 && <p className="turni">{aperte.map(x => <Link key={x.id} href={`/quadro?ricerca=${x.id}`} aria-current={x.id === r.id ? 'page' : undefined}>{x.comune}{!!x.prova && ' (prova)'}</Link>)}</p>}
      {!r || !q ? <section className="scheda"><h1>Nessuna ricerca in corso</h1>{chiusa && <p>L&apos;ultima, a {chiusa.comune}, si è conclusa il {dataOra(chiusa.chiusa_il)}.</p>}</section> : <>
        <section className="scheda"><h1>{r.comune}{r.localita && `, ${r.localita}`}</h1><p className="nota">Ricerca in corso dal {dataOra(r.inizio)}. Situazione alle {ora.slice(11)}, si aggiorna da sola.</p>
          <ul className="quadro-numeri">{([['Soccorritori sul posto', q.presenti, 'gruppo'], ['Intervenuti in tutto', q.intervenuti, 'casco'], ['Squadre in attività', fuori, 'scarpone'], ['Zone battute', q.battute.length, 'Z']] as const).map(([nome, n, icona]) =>
            <li key={nome}><Icona di={icona} lato={34} /><strong>{n}</strong>{nome}</li>)}</ul></section>
        <section className="scheda"><h2>Mappa</h2>
          <Mappa disegni={q.mappa.disegni} riferimenti={q.mappa.riferimenti} punti={[]} segni={[]} percorsi={[]} centro={q.luogo ? [q.luogo.lat, q.luogo.lon] : null} />
          <p className="nota">UPN: ultimo punto noto. PUA: punto di ultimo avvistamento. Il cerchio è l&apos;area di ricerca, 1 km di raggio. UCL: unità di comando locale.</p></section>
        <section className="scheda"><h2>Squadre <span className="conta">{q.squadre.length}</span></h2>
          {q.squadre.length ? <ul className="quadro-squadre">{q.squadre.map(s => { const [classe, testo] = situazione(s); return <li key={s.id}>
            <Icona di={s.tipo} lato={34} /><span><strong>{s.nome}</strong>{s.missione && ` · ${s.missione}`}<small>{[s.uscita && `uscita ${oraBreve(s.uscita, ora)}`, s.rientro && `rientro ${oraBreve(s.rientro, ora)}`].filter(Boolean).join(', ')}</small></span>
            <span className={`stato ${classe}`}>{testo}</span></li>; })}</ul> : <p className="nota">Nessuna squadra ancora composta.</p>}</section>
        <div className="quadro-due">{elenco('Presenti per ente', q.enti)}{elenco('Presenti per specializzazione', q.specialita, true)}</div></>}
    </main></>);
}
