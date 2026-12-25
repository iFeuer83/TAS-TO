'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { avvisi, avvisoBuio, cielo, daOra, luce, ORE_AVVISI, previsioni, type Luogo, type Ora } from '@/lib/meteo';
import { adesso as leggiOra } from '@/lib/tempo';
import Icona from './Icona';

function usaMeteo({ lat, lon }: Luogo) {
  const [ore, setOre] = useState<Ora[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [adesso, setAdesso] = useState('');
  useEffect(() => {
    let vivo = true;
    const carica = () => { setAdesso(leggiOra()); previsioni({ lat, lon }).then(o => { if (vivo) { setOre(o); setErrore(false); } }, () => { if (vivo) setErrore(true); }); };
    carica();
    const t = setInterval(carica, 60000);
    return () => { vivo = false; clearInterval(t); };
  }, [lat, lon]);
  return { ore, errore, adesso };
}

/** Riquadro nella testata: tempo attuale, criticita', alba e tramonto. */
export function MeteoTestata({ luogo, fuori, href }: { luogo: Luogo; fuori: number; href: string }) {
  const { ore, errore, adesso } = usaMeteo(luogo);
  if (!adesso) return null;
  const ora = ore ? daOra(ore, adesso)[0] : undefined, l = luce(adesso.slice(0, 10), luogo), buio = avvisoBuio(adesso, luogo, fuori);
  const lista = [...(buio ? [buio] : []), ...(ore ? avvisi(ore, adesso) : [])], forte = lista.some(a => a.forte);
  return <Link href={href} className="meteo-testata" title={lista.length ? lista.map(a => a.titolo).join(', ') : 'Meteo e luce'}>
    {ora ? <span className="tempo"><Icona di={cielo(ora.codice)[0]} lato={36} /><strong>{Math.round(ora.temp)}°</strong><span className="nascosto">{cielo(ora.codice)[1]}</span></span> : <span className="tempo assente">{errore || ore ? 'Meteo n.d.' : '…'}</span>}
    {lista.length > 0 && <span className={`allarme ${forte ? 'pulsa' : ''}`}><Icona di="attenzione" lato={26} />{lista.length === 1 ? '1 avviso' : `${lista.length} avvisi`}</span>}
    <span className="alba"><Icona di="alba" lato={24} /><span className="nascosto">Alba</span>{l.alba}</span>
    <span className="tramonto"><Icona di="tramonto" lato={24} /><span className="nascosto">Tramonto</span>{l.tramonto}</span></Link>;
}

/** Striscia sotto la testata, visibile in tutte le schede della ricerca. */
export function AvvisiMeteo({ luogo, fuori, href }: { luogo: Luogo; fuori: number; href: string }) {
  const { ore, errore, adesso } = usaMeteo(luogo);
  if (!adesso) return null;
  const buio = avvisoBuio(adesso, luogo, fuori), lista = [...(buio ? [buio] : []), ...(ore ? avvisi(ore, adesso) : [])];
  const muto = errore || (ore && !daOra(ore, adesso).length);
  if (!lista.length && !muto) return null;
  return <Link href={href} className={`meteo-avvisi solo-schermo ${lista.some(a => a.forte) ? 'forte' : ''}`} role="status">
    {lista.map(a => <span key={a.titolo} className={a.forte ? 'forte' : ''}><Icona di={a.icona} lato={30} /><span><strong>{a.titolo}</strong> {a.testo}</span></span>)}
    {muto && <span>Previsioni meteo non disponibili: gli avvisi di pioggia, vento e temperatura sono fermi.</span>}</Link>;
}

const giornoIt = (g: string) => new Date(`${g}T12:00:00Z`).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
export default function Meteo({ luogo, fuori }: { luogo: Luogo; fuori: number }) {
  const { ore, errore, adesso } = usaMeteo(luogo);
  if (!adesso) return <p className="scheda">Caricamento…</p>;
  const oggi = adesso.slice(0, 10), l = luce(oggi, luogo), prossime = ore ? daOra(ore, adesso) : [], ora = prossime[0];
  const buio = avvisoBuio(adesso, luogo, fuori), lista = [...(buio ? [buio] : []), ...(ore ? avvisi(ore, adesso) : [])];
  const giorni = [...new Set(prossime.map(o => o.t.slice(0, 10)))].slice(0, 3);
  return (<>
    <section className="scheda"><h2>Avvisi per le prossime {ORE_AVVISI} ore</h2>
      {lista.map(a => <p key={a.titolo} className={`avviso-meteo ${a.forte ? 'forte' : ''}`}><Icona di={a.icona} lato={44} /><span><strong>{a.titolo}</strong><br />{a.testo}</span></p>)}
      {ora ? !lista.length && <p>Nessuna criticità prevista.</p> : <p className="avviso">{errore || ore ? 'Previsioni meteo non disponibili in questo momento. Riprovo da solo ogni minuto.' : 'Caricamento delle previsioni…'}</p>}
    </section>
    <div className="coppia">
      {ora && <section className="scheda"><h2>Adesso</h2><div className="adesso"><Icona di={cielo(ora.codice)[0]} lato={76} /><strong>{Math.round(ora.temp)}°</strong><span>{cielo(ora.codice)[1]}<br />percepiti {Math.round(ora.percepita)}°<br />vento {Math.round(ora.vento)} km/h, raffiche {Math.round(ora.raffica)}</span></div></section>}
      <section className="scheda"><h2>Luce e luna, {giornoIt(oggi)}</h2><dl className="luce">
        <div><dt>Prima luce</dt><dd>{l.primaLuce}</dd></div><div><dt>Alba</dt><dd>{l.alba}</dd></div><div><dt>Tramonto</dt><dd>{l.tramonto}</dd></div><div><dt>Ultima luce</dt><dd>{l.ultimaLuce}</dd></div>
        <div><dt>Luna sorge</dt><dd>{l.luna.sorge}</dd></div><div><dt>Luna tramonta</dt><dd>{l.luna.tramonta}</dd></div><div><dt>Luna illuminata</dt><dd>{l.luna.percento}%, {l.luna.crescente ? 'crescente' : 'calante'}</dd></div></dl>
        <p className="nota">Orari con orizzonte libero: in valle il sole sparisce prima dietro i monti.</p></section>
    </div>
    {giorni.length > 0 && <section className="scheda"><h2>Prossime 24 ore</h2><div className="scorri"><table className="orario"><thead><tr><th>Ora</th><th>Cielo</th><th>Temp.</th><th>Percepita</th><th>Pioggia</th><th>Prob.</th><th>Vento</th><th>Raffiche</th></tr></thead>
      <tbody>{prossime.slice(0, 24).map(o => <tr key={o.t}><td className="num"><strong>{o.t.slice(11)}</strong>{o.t.slice(0, 10) !== oggi && <small>domani</small>}</td><td><span className="spec"><Icona di={cielo(o.codice)[0]} lato={28} />{cielo(o.codice)[1]}</span></td><td className="num">{Math.round(o.temp)}°</td><td className="num">{Math.round(o.percepita)}°</td><td className="num">{o.neve ? `${o.neve.toFixed(1)} cm neve` : o.pioggia ? `${o.pioggia.toFixed(1)} mm` : '–'}</td><td className="num">{o.prob === null ? '–' : `${o.prob}%`}</td><td className="num">{Math.round(o.vento)} km/h</td><td className="num">{Math.round(o.raffica)} km/h</td></tr>)}</tbody></table></div></section>}
    {giorni.length > 0 && <section className="scheda"><h2>Prossimi giorni</h2><div className="giorni">{giorni.map(g => { const x = prossime.filter(o => o.t.startsWith(g)), e = luce(g, luogo), peggio = Math.max(...x.map(o => o.codice)); return <div key={g}><h3>{giornoIt(g)}</h3><span className="spec"><Icona di={cielo(peggio)[0]} lato={40} />{cielo(peggio)[1]}</span><p>da {Math.round(Math.min(...x.map(o => o.temp)))}° a {Math.round(Math.max(...x.map(o => o.temp)))}°, pioggia {x.reduce((a, o) => a + o.pioggia, 0).toFixed(1)} mm<br />raffiche fino a {Math.round(Math.max(...x.map(o => o.raffica)))} km/h<br />luce dalle {e.primaLuce} alle {e.ultimaLuce}</p></div>; })}</div></section>}
  </>);
}
