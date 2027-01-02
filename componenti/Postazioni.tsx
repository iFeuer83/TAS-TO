'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { prendiPosto } from '@/app/azioni';
import type { Postazioni as Posti } from '@/lib/postazioni';
import { dataOra } from '@/lib/tempo';
import Aggiorna from './Aggiorna';
import Modulo from './Modulo';
import NuovoTas from './NuovoTas';

type Posto = { posto: keyof Posti; titolo: string; nome: string | null; dal: string | null; mio: boolean };
type Props = { senzaTas: string | null; ricercaId: number; turnoId: number; posti: Posto[]; chiedi: boolean; inTurno: string[]; elenco: string[]; admin: boolean };
/** Le due postazioni che possono scrivere. Chi non ne ha una consulta soltanto; il server controlla comunque ogni salvataggio. */
export default function Postazioni({ senzaTas, ricercaId, turnoId, posti, chiedi, inTurno, elenco, admin }: Props) {
  const [voluta, setVoluta] = useState(false), aperta = voluta || chiedi;
  const finestra = useRef<HTMLDialogElement>(null), mia = posti.find(p => p.mio);
  useEffect(() => { const d = finestra.current!; if (!aperta) d.close(); else if (!d.open) d.showModal(); }, [aperta]);
  const chiudi = () => setVoluta(false);
  const dati = <><input type="hidden" name="ricerca_id" value={ricercaId} /><input type="hidden" name="turno_id" value={turnoId} /></>;
  return <>{senzaTas && <p className="manca-tas solo-schermo" role="alert"><Link href={senzaTas}><strong>Manca l&apos;operatore TAS 2 nel turno.</strong> {admin ? 'Gli operatori non possono salvare finché non è indicato: ' : 'Non si può salvare altro finché non è indicato: '}aprilo nei dati del turno.</Link></p>}<p className={`postazione solo-schermo ${mia || admin ? '' : 'consulta'}`}>{mia ? <span>Questo PC: <strong>{mia.titolo}</strong>{mia.nome && `, ${mia.nome}`}</span>
      : <span><strong>{admin ? 'Admin: puoi modificare anche senza postazione.' : 'Solo consultazione.'}</strong> {posti.map(p => `${p.titolo}: ${p.dal ? p.nome ?? 'occupata' : 'libera'}`).join(' · ')}</span>}
      <button type="button" onClick={() => setVoluta(true)}>{mia ? 'Cambia' : 'Prendi una postazione'}</button></p>
    <dialog ref={finestra} className="posti-dialogo" aria-labelledby="posti-titolo" onCancel={e => { if (chiedi) e.preventDefault(); }} onClose={() => { if (chiedi) finestra.current?.showModal(); else chiudi(); }}>
      {aperta && <><Aggiorna /><h2 id="posti-titolo">Che postazione è questo PC?</h2>
        <p className="nota">Possono scrivere solo due PC: uno al gestionale e uno a Global Mapper. Gli altri consultano. Si sceglie di nuovo a ogni cambio turno.</p>
        {posti.map(p => <Modulo key={p.posto} azione={prendiPosto} fatto={chiudi} avviso="" className={`posto-scelta ${p.mio ? 'mio' : p.dal ? 'preso' : ''}`}
          conferma={p.dal ? `La postazione ${p.titolo} è in uso su un altro PC dal ${dataOra(p.dal)}.\n\nPrenderla? L'altro PC passa in sola consultazione e perde quello che non ha salvato.` : undefined}>
          {dati}<input type="hidden" name="posto" value={p.posto} /><input type="hidden" name="forza" value={p.dal ?? ''} />
          <div><strong>{p.titolo}</strong><span>{p.nome ?? 'Operatore da segnare'}</span><small>{p.mio ? 'È questo PC' : p.dal ? `In uso su un altro PC dal ${dataOra(p.dal)}` : 'Libera'}</small></div>
          {!p.mio && !p.nome && <Nome inTurno={inTurno} elenco={elenco} admin={admin} />}
          {!p.mio && <button className={p.dal ? '' : 'primario'}>{p.dal ? 'Prendi questa postazione' : 'Entra qui'}</button>}
        </Modulo>)}
        <Modulo azione={prendiPosto} fatto={chiudi} avviso="" className="posti-fine">{dati}<input type="hidden" name="posto" value="consulta" />
          <p className="comandi"><button>{mia ? admin ? 'Lascia la postazione' : 'Lascia la postazione e consulta' : admin ? 'Resto senza postazione' : 'Solo consultazione'}</button>{!chiedi && <button type="button" className="testo" onClick={chiudi}>Chiudi</button>}</p></Modulo>
      </>}
    </dialog></>;
}

function Nome({ inTurno, elenco, admin }: { inTurno: string[]; elenco: string[]; admin: boolean }) {
  const [nome, setNome] = useState('');
  const voci = [...new Set([...inTurno, ...elenco, ...(nome ? [nome] : [])])];
  return <div className="posto-nome"><label>Chi è l&apos;operatore TAS 2? <select name="nome" required value={nome} onChange={e => setNome(e.target.value)}><option value="">Scegli…</option>{voci.map(n => <option key={n}>{n}</option>)}</select></label><NuovoTas admin={admin} fatto={setNome} /></div>;
}
