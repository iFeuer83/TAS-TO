import { creaSimulazione } from '@/app/azioni';
import Modulo from './Modulo';
export default function NuovaSimulazione() {
  return <details className="scheda"><summary>Simulazione per prove e addestramento</summary>
    <Modulo azione={creaSimulazione}>
      <p>Crea una ricerca di prova con soccorritori inventati, che si registrano un po&apos; alla volta. Non tocca le ricerche e i dati veri, e alla fine la elimini con un clic.</p>
      <div className="campi">
        <label>Quanti soccorritori <input name="quanti" type="number" min={1} max={100} defaultValue={20} required /></label>
        <label>Arrivano <select name="minuti" defaultValue="60"><option value="0">tutti subito</option><option value="10">in 10 minuti</option><option value="30">in mezz&apos;ora</option><option value="60">in un&apos;ora</option><option value="120">in due ore</option></select></label>
      </div><button className="primario">Avvia simulazione</button></Modulo></details>;
}
