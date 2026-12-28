import { redirect } from 'next/navigation';
import { accedi } from '../azioni';
import { utenteCorrente } from '@/lib/auth';
import Icona, { Scena } from '@/componenti/Icona';
import Modulo from '@/componenti/Modulo';
export const dynamic = 'force-dynamic';
export default async function Login() {
  if (await utenteCorrente()) redirect('/');
  return (
    <><main className="login">
      <img src="/logo.png" alt="Vigili del Fuoco, Topografia Applicata al Soccorso" width={150} height={150} />
      <div className="nome"><h1>Gestionale TAS-TO</h1><p>Comando Vigili del Fuoco Torino<br /><small>© by F.R. · versione {process.env.VERSIONE}</small></p></div>
      <Modulo azione={accedi} avviso="">
        <label>Utente <input name="nome" autoComplete="username" autoCapitalize="none" required /></label>
        <label>Password <input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primario">Entra</button>
      </Modulo>
    </main><div className="cielo">
      <span className="volo sinistra"><Icona di="elicottero" lato={72} /></span><span className="volo destra"><Icona di="drone" lato={66} /></span>
      <Scena senzaVoli />
    </div></>);
}
