'use client';
import { useCallback, useEffect, useState, useTransition } from 'react';
import { cercaGruppi, inviaTelegram, scegliGruppo } from '@/app/telegram';
import { METEO_IGNOTO, previsioni, testoMeteo } from '@/lib/meteo';
import { adesso } from '@/lib/tempo';
import AllegaMappa, { type DatiFoto } from './AllegaMappa';
import Modulo from './Modulo';

export function Messaggio({ ricercaId, iniziale, aggiunte, operatori, gruppo, prova, admin, foto, io }: { io: string; foto: DatiFoto; ricercaId: number; iniziale: string; aggiunte: { id: number; riga: string }[]; operatori: string[]; gruppo: string | null; prova: boolean; admin: boolean }) {
  // In una simulazione invia solo l'admin.
  const fermo = prova && !admin;
  const testata = prova ? '⚠️ PROVA - SIMULAZIONE, dati inventati ⚠️\n\n' : '';
  const [testo, setTesto] = useState(iniziale);
  const [operatore, setOperatore] = useState(operatori.includes(io) ? io : '');
  const [copiato, setCopiato] = useState(false);
  const [pronta, setPronta] = useState(true);
  const segna = useCallback((ok: boolean) => setPronta(ok), []);
  // Il meteo prende il posto della sua riga: le correzioni gia' fatte, o la riga tolta, restano come sono.
  const [lat, lon] = foto.centro ?? [];
  useEffect(() => {
    if (lat === undefined || lon === undefined) return;
    let via = false;
    previsioni({ lat, lon }).then(o => { if (!via) setTesto(t => t.replace(METEO_IGNOTO, () => testoMeteo(o, adesso()))); }, () => {});
    return () => { via = true; };
  }, [lat, lon]);
  const firma = operatore ? `\n\nInviato da: ${operatore} (TAS 2)` : '';
  return (
    <Modulo azione={inviaTelegram} className="scheda" avviso="Registrato">
      <h2>Messaggio proposto</h2>
      <p className="nota">Correggi o aggiungi quello che serve. Non parte nulla finché non confermi. {gruppo ? `Gruppo: ${gruppo}.` : 'Il gruppo non è ancora collegato: puoi copiare il testo e incollarlo tu.'}</p>
      <input type="hidden" name="ricerca_id" value={ricercaId} />
      <textarea name="testo" rows={18} value={testo} onChange={e => setTesto(e.target.value)} aria-label="Testo del messaggio" />
      {aggiunte.length > 0 && <details><summary>Aggiungi dal cronologico</summary>{aggiunte.map(a => <p key={a.id} className="aggiunta"><button type="button" disabled={testo.includes(a.riga)} onClick={() => setTesto(`${testo}\n${a.riga}`)}>Aggiungi</button> <span>{a.riga}</span></p>)}</details>}
      <AllegaMappa dati={foto} pronta={segna} />
      <label>Inviato da (operatore TAS 2) <select name="operatore" value={operatore} onChange={e => setOperatore(e.target.value)} required><option value="">Scegli…</option>{operatori.map(o => <option key={o}>{o}</option>)}</select></label>
      {!operatori.length && <p className="avviso">L&apos;elenco è vuoto: un admin aggiunge gli operatori TAS 2 in Impostazioni.</p>}
      <p className="comandi">
        <button className="primario" name="cosa" value="telegram" disabled={!gruppo || fermo || !pronta} onClick={e => { if (!window.confirm(`Inviare il messaggio al gruppo ${gruppo}?`)) e.preventDefault(); }}>Invia su Telegram</button>{' '}
        <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(testata + testo + firma); setCopiato(true); setTimeout(() => setCopiato(false), 3000); } catch { window.alert('Copia non riuscita: seleziona il testo e copialo a mano.'); } }}>{copiato ? 'Copiato' : 'Copia testo'}</button>{' '}
        <button name="cosa" value="a mano" disabled={fermo}>L&apos;ho inviato a mano</button>
      </p>
    </Modulo>);
}

export function Collega({ attuale }: { attuale: string | null }) {
  const [inCorso, avvia] = useTransition();
  const [esito, setEsito] = useState('');
  const [gruppi, setGruppi] = useState<{ id: number; nome: string }[]>([]);
  return <section className="scheda"><h2>Telegram</h2>
    <p>{attuale ? <>Gruppo collegato: <strong>{attuale}</strong></> : 'Nessun gruppo collegato.'}</p>
    <p className="nota">Aggiungi il bot al gruppo (se c&apos;è già, toglilo e rimettilo), poi premi il pulsante. Scegliendo il gruppo parte un breve messaggio di prova.</p>
    <button type="button" disabled={inCorso} onClick={() => avvia(async () => { setEsito(''); const x = await cercaGruppi(); setGruppi(x.gruppi ?? []); setEsito(x.errore ?? (x.gruppi?.length ? '' : 'Nessun gruppo trovato: togli il bot dal gruppo, aggiungilo di nuovo e riprova.')); })}>Cerca i gruppi</button>
    {gruppi.map(g => <p key={g.id}><button type="button" disabled={inCorso} onClick={() => avvia(async () => { const x = await scegliGruppo(g.id, g.nome); setEsito(x.errore ?? 'Gruppo collegato.'); setGruppi([]); })}>Collega {g.nome}</button></p>)}
    <p className="esito" role="status">{inCorso ? 'Attendi…' : esito}</p></section>;
}
