'use client';
import { useState, useTransition, type FormEvent, type ReactNode } from 'react';
import type { Esito } from '@/app/azioni';

/** Modulo che mostra gli errori senza perdere quanto gia' scritto. */
export default function Modulo({ azione, children, className, fatto, conferma, avviso = 'Salvato' }: {
  azione: (f: FormData) => Promise<Esito>; children: ReactNode; className?: string;
  fatto?: () => void; conferma?: string; avviso?: string;
}) {
  const [inCorso, avvia] = useTransition();
  const [errore, setErrore] = useState('');
  const [ok, setOk] = useState(false);
  function invia(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (conferma && !window.confirm(conferma)) return;
    const dati = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    setErrore(''); setOk(false);
    avvia(async () => {
      try {
        const r = await azione(dati);
        if (r?.errore) setErrore(r.errore);
        else { setOk(true); fatto?.(); }
      } catch (x) {
        if ((x as { digest?: string }).digest?.startsWith('NEXT_')) throw x;
        setErrore('Non salvato: controlla la connessione e riprova.');
      }
    });
  }
  return (
    <form onSubmit={invia} className={className} aria-busy={inCorso}>
      <fieldset disabled={inCorso}>{children}</fieldset>
      <p className="esito" role="status">{errore ? <span className="errore">{errore}</span> : inCorso ? 'Salvataggio…' : ok ? avviso : ''}</p>
    </form>
  );
}
