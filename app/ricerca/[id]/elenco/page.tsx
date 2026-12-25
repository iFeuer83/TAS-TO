import Link from 'next/link';
import Aggiorna from '@/componenti/Aggiorna';
import Elenco from '@/componenti/Elenco';
import SceltaTurno from '@/componenti/SceltaTurno';
import Stampa from '@/componenti/Stampa';
import Testata from '@/componenti/Testata';
import { elenco, inAttesa, partenzeSospese, presenti, voci } from '@/lib/dati';
import { contesto } from '@/lib/pagina';
import { adesso, dataOra, perInput } from '@/lib/tempo';
export const dynamic = 'force-dynamic';
export default async function PaginaElenco({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ turno?: string }> }) {
  const { utente, ricerca: r, turni, turno: t, scelto } = await contesto(params, searchParams);
  const chiusa = r.stato === 'chiusa';
  const [righe, qui, sospese, attesa, v] = await Promise.all([elenco(t, turni), presenti(r.id), partenzeSospese(), inAttesa(), voci()]);
  return (<><Testata utente={utente} ricerca={r} attiva="elenco" turno={scelto} /><Aggiorna /><main className="ampio">
    <Elenco righe={righe} presenti={qui} sospese={sospese} ricercaId={r.id} giorno={t.inizio} ora={perInput(adesso())} riferimento={chiusa && t.fine ? t.fine : adesso()} bloccato={chiusa} enti={v.enti} spec={v.spec} dati={<>
      <p className="ministero">Dipartimento dei Vigili del Fuoco del Soccorso Pubblico e della Difesa Civile</p>
      <h1>Elenco soccorritori</h1>
      <dl><div><dt>Località</dt><dd>{r.localita ? `${r.localita}, ` : ''}{r.comune}</dd></div>
        <div><dt>Turno TAS</dt><dd>{t.turno_tas}</dd></div><div><dt>Inizio</dt><dd>{dataOra(t.inizio)}</dd></div><div><dt>Fine</dt><dd>{dataOra(t.fine)}</dd></div>
        <div><dt>Telefono PCA</dt><dd>{t.telefono_pca}</dd></div><div><dt>UHF</dt><dd>{t.canale_uhf}</dd></div><div><dt>VHF</dt><dd>{t.canale_vhf}</dd></div></dl>
    </>} comandi={<>
    <SceltaTurno turni={turni} turno={t} base={`/ricerca/${r.id}/elenco`} />
    <p className="solo-schermo"><Stampa /> <a className="bottone" href={`/ricerca/${r.id}/csv?turno=${t.id}`}>Esporta per Excel</a>
      {!chiusa && attesa.length > 0 && <> <Link className="bottone attesa" href={`/ricerca/${r.id}`}>{attesa.length} registrazioni in attesa</Link></>}</p>
    </>} />
  </main></>);
}
