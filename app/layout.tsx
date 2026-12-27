import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/space-grotesk/700.css';
import './globals.css';
import Rete from '@/componenti/Rete';
export const metadata: Metadata = { title: 'Gestionale TAS-TO', description: 'Gestionale soccorritori, nucleo TAS Torino' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="it"><body><Rete />{children}<footer className="piede">Gestionale TAS-TO · versione {process.env.VERSIONE} · © by F.R.</footer></body></html>;
}
