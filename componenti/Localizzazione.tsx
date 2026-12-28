import { accendiPosizioni, pulisciSegnalazioni, spegniPosizioni } from '@/app/posizioni';
import Modulo from './Modulo';

export type Archivio = { id: number; comune: string; stato: string; punti: number; foto: number; percorsi: number };

export default function Localizzazione({ bot, archivio }: { bot: string | null; archivio: Archivio[] }) {
  return (<section className="scheda"><h2>Localizzazione soccorritori (prova)</h2>
    <p>Stato: <strong>{bot ? 'attiva' : 'spenta'}</strong></p>
    {bot ? <>
      <p>Link da dare ai soccorritori (anche nel messaggio di conferma del modulo Google):<br /><a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">https://t.me/{bot}</a></p>
      <Modulo azione={spegniPosizioni} avviso="" conferma="Spegnere la localizzazione? Numeri e posizioni raccolti vengono cancellati."><button>Spegni</button></Modulo>
    </> : <Modulo azione={accendiPosizioni} avviso=""><p className="nota">Collega il bot di Telegram dedicato. Finché è spenta, il gestionale lavora come prima.</p><button className="primario">Attiva</button></Modulo>}
    {archivio.length > 0 && <><h3>Archivio reperti, punti e percorsi</h3>
      <p className="nota">Le foto originali restano nella chat Telegram di chi le ha mandate: qui si cancellano dal gestionale. Gli SOS non si cancellano.</p>
      {archivio.map(a => <div key={a.id} className="archivio-riga"><span><strong>{a.comune}</strong>{a.stato !== 'aperta' && ' (chiusa)'} · {a.punti} reperti e punti, {a.foto} con foto, {a.percorsi} percorsi</span>
        <span>{([['foto', 'Elimina foto', a.foto], ['punti', 'Elimina reperti e punti', a.punti], ['percorsi', 'Elimina percorsi', a.percorsi]] as const).filter(x => x[2]).map(([cosa, nome]) =>
          <Modulo key={cosa} azione={pulisciSegnalazioni} avviso="" className="tappa" conferma={`${nome} di ${a.comune}? Non si possono recuperare.`}><input type="hidden" name="ricerca_id" value={a.id} /><input type="hidden" name="cosa" value={cosa} /><button>{nome}</button></Modulo>)}</span></div>)}</>}
  </section>);
}
