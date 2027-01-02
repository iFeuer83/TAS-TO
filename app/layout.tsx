import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/space-grotesk/700.css';
import './globals.css';
import Rete from '@/componenti/Rete';
const nome = 'Gestionale TAS-TO', descrizione = 'Gestionale soccorritori, nucleo TAS Torino';
const sito = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const metadata: Metadata = {
  title: nome, description: descrizione,
  // Chi condivide il link vede logo e titolo, mai i dati della ricerca.
  ...(sito ? { metadataBase: new URL(`https://${sito}`) } : {}),
  openGraph: { title: nome, description: descrizione, siteName: nome, locale: 'it_IT', type: 'website' },
  appleWebApp: { capable: true, title: 'TAS-TO', statusBarStyle: 'black' }
};
export const viewport: Viewport = { themeColor: '#1c2126' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="it"><body><Rete />{children}<footer className="piede">Gestionale TAS-TO · versione {process.env.VERSIONE} · © by F.R.</footer></body></html>;
}
