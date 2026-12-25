'use client';
import { useRef } from 'react';
import { eliminaRicerca } from '@/app/azioni';
import Modulo from './Modulo';
export default function Elimina({ id, nome, relazione, persone, squadre }: { id: number; nome: string; relazione: string; persone: number; squadre: number }) {
  const finestra = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" onClick={() => finestra.current?.showModal()}>Elimina</button>
    <dialog ref={finestra} aria-label="Elimina ricerca"><Modulo azione={eliminaRicerca} avviso="" conferma={`Eliminare per sempre la ricerca di ${nome}? Non si può recuperare.`}>
      <h2>Elimina la ricerca di {nome}</h2><input type="hidden" name="id" value={id} />
      <p className="avviso"><strong>Eliminazione definitiva.</strong> {relazione}. Si perdono turni, {squadre === 1 ? '1 squadra' : `${squadre} squadre`}, mission, cronologico ed esiti.</p>
      {persone > 0 && <><h3>I {persone} soccorritori registrati</h3><div className="scelta">
        <label><input type="radio" name="persone" value="attesa" required /> Rimettili in attesa, da assegnare a un&apos;altra ricerca</label>
        <label><input type="radio" name="persone" value="elimina" required /> Elimina anche loro</label></div></>}
      <p className="comandi"><button className="primario">Elimina ricerca</button> <button type="button" onClick={() => finestra.current?.close()}>Annulla</button></p></Modulo></dialog></>;
}
