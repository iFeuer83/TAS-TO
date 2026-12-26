import { creaSimulazione, eliminaSimulazione } from '@/app/azioni';
import type { Simulazione } from '@/lib/dati';
import Modulo from './Modulo';
export default function NuovaSimulazione({ s }: { s?: Simulazione }) {
  if (s) return <section className="scheda"><h2>Simulazione in corso</h2>
    <p>{s.arrivati} soccorritori arrivati, {s.in_arrivo} ancora in arrivo. {s.ricerca_id ? 'Un operatore ha aperto la ricerca di prova.' : 'Nessuno ha ancora aperto la ricerca: lo fa l\'operatore, come se arrivasse per primo.'}</p>
    <Modulo azione={eliminaSimulazione} avviso="" conferma="Eliminare la simulazione, la sua ricerca e tutti i dati inventati?"><input type="hidden" name="id" value={s.id} /><button>Elimina simulazione</button></Modulo></section>;
  return <details className="scheda"><summary>Simulazione per prove e addestramento</summary>
    <Modulo azione={creaSimulazione} avviso="Simulazione avviata">
      <p>Fa arrivare soccorritori inventati un po&apos; alla volta, come dal QR. La ricerca la apre poi l&apos;operatore, scegliendo la località. I dati veri non vengono toccati.</p>
      <div className="campi">
        <label>Quanti soccorritori <input name="quanti" type="number" min={1} max={100} defaultValue={20} required /></label>
        <label>Arrivano <select name="minuti" defaultValue="5"><option value="0">tutti subito</option><option value="5">in 5 minuti</option><option value="10">in 10 minuti</option><option value="30">in mezz&apos;ora</option><option value="60">in un&apos;ora</option><option value="120">in due ore</option></select></label>
      </div><button className="primario">Fai arrivare i soccorritori</button></Modulo></details>;
}
