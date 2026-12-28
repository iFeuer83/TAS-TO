import { accendiPosizioni, spegniPosizioni } from '@/app/posizioni';
import Modulo from './Modulo';

export default function Localizzazione({ bot }: { bot: string | null }) {
  return (<section className="scheda"><h2>Localizzazione soccorritori (prova)</h2>
    <p>Stato: <strong>{bot ? 'attiva' : 'spenta'}</strong></p>
    {bot ? <>
      <p>Link da dare ai soccorritori (anche nel messaggio di conferma del modulo Google):<br /><a href={`https://t.me/${bot}`} target="_blank" rel="noreferrer">https://t.me/{bot}</a></p>
      <Modulo azione={spegniPosizioni} avviso="" conferma="Spegnere la localizzazione? Numeri e posizioni raccolti vengono cancellati."><button>Spegni</button></Modulo>
    </> : <Modulo azione={accendiPosizioni} avviso=""><p className="nota">Collega il bot di Telegram dedicato. Finché è spenta, il gestionale lavora come prima.</p><button className="primario">Attiva</button></Modulo>}
  </section>);
}
