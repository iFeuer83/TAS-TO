'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { collegato } from '@/lib/rete';
/** Rilegge i dati ogni 15 secondi, cosi' le nuove registrazioni compaiono da sole. */
export default function Aggiorna() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(async () => { if (!document.hidden && await collegato()) router.refresh(); }, 15000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
