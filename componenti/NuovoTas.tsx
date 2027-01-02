'use client';
import { useState, useTransition } from 'react';
import { aggiungiOperatore } from '@/app/azioni';
/** Aggiunta veloce di un TAS 2 che manca dall'elenco. Non e' un modulo: sta dentro altri moduli. */
export default function NuovoTas({ admin, fatto }: { admin: boolean; fatto: (nome: string) => void }) {
  const [aperto, setAperto] = useState(false), [cognome, setCognome] = useState(''), [nome, setNome] = useState('');
  const [errore, setErrore] = useState(''), [inCorso, avvia] = useTransition();
  if (!admin) return <p className="nota">Manca un nome? Un admin lo aggiunge da Impostazioni, anche dal suo telefono: qui compare da solo.</p>;
  if (!aperto) return <p><button type="button" className="testo" onClick={() => setAperto(true)}>Manca un nome? Aggiungilo</button></p>;
  const salva = () => avvia(async () => {
    try {
      const r = await aggiungiOperatore(cognome, nome);
      if ('errore' in r) return setErrore(r.errore);
      fatto(r.nome); setAperto(false); setCognome(''); setNome(''); setErrore('');
    } catch { setErrore('Non salvato: controlla la connessione e riprova.'); }
  });
  const invio = (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); salva(); } };
  return <div className="nuovo-tas" onKeyDown={invio}><label>Cognome <input value={cognome} onChange={e => setCognome(e.target.value)} autoFocus /></label><label>Nome <input value={nome} onChange={e => setNome(e.target.value)} /></label>
    <button type="button" disabled={inCorso || !cognome.trim() || !nome.trim()} onClick={salva}>Aggiungi</button> <button type="button" className="testo" onClick={() => setAperto(false)}>Annulla</button>
    {errore && <p className="errore" role="alert">{errore}</p>}</div>;
}
