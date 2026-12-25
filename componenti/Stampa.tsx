'use client';
import { useEffect } from 'react';
/** Dalla pagina Stampe si arriva con ?stampa=1: la finestra di stampa si apre da sola. */
export default function Stampa() {
  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has('stampa')) return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return <button onClick={() => window.print()}>Stampa</button>;
}
