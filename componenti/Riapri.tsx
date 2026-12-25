'use client';
import { useRef, useState } from 'react';
import { riapriRicerca } from '@/app/azioni';
import { RIAPERTURE } from '@/lib/esito';
import Modulo from './Modulo';
export default function Riapri({ id, nome }: { id: number; nome: string }) {
  const finestra = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState('');
  return <>
    <button type="button" onClick={() => finestra.current?.showModal()}>Riapri</button>
    <dialog ref={finestra} aria-label="Riapri ricerca"><Modulo azione={riapriRicerca} avviso="">
      <h2>Riapri la ricerca di {nome}</h2><input type="hidden" name="id" value={id} />
      <h3>Perché si riapre?</h3>
      <div className="scelta">{[...RIAPERTURE, 'Altro'].map(m => <label key={m}><input type="radio" name="motivo" value={m} required checked={motivo === m} onChange={() => setMotivo(m)} /> {m}</label>)}</div>
      {motivo === 'Altro' && <label>Motivo <input name="altro" required maxLength={200} /></label>}
      <p className="comandi"><button className="primario">Riapri ricerca</button> <button type="button" onClick={() => finestra.current?.close()}>Annulla</button></p></Modulo></dialog></>;
}
