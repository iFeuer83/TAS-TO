'use client';
import { useEffect, useState } from 'react';
import { collegato } from '@/lib/rete';
/** Avvisa quando manca la rete e impedisce di lasciare la pagina, che altrimenti andrebbe persa. */
export default function Rete() {
  const [assente, setAssente] = useState(false);
  useEffect(() => {
    let fuori = false;
    const controlla = async () => { fuori = !(await collegato()); setAssente(fuori); };
    const subito = () => { fuori = true; setAssente(true); };
    const clic = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[href]');
      if (a && (fuori || !navigator.onLine)) { e.preventDefault(); e.stopPropagation(); window.alert('Manca la rete: resta su questa pagina finché non torna.'); }
    };
    const esci = (e: BeforeUnloadEvent) => { if (fuori) e.preventDefault(); };
    const t = setInterval(controlla, 10000);
    window.addEventListener('offline', subito); window.addEventListener('online', controlla);
    window.addEventListener('beforeunload', esci); document.addEventListener('click', clic, true);
    return () => { clearInterval(t); window.removeEventListener('offline', subito); window.removeEventListener('online', controlla); window.removeEventListener('beforeunload', esci); document.removeEventListener('click', clic, true); };
  }, []);
  return assente ? <p className="senza-rete solo-schermo" role="alert"><strong>MANCA LA RETE.</strong> Quello che vedi è fermo all&apos;ultimo aggiornamento. Non ricaricare e non cambiare pagina; annota su carta.</p> : null;
}
