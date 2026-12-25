import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
export const metadata: Metadata = { title: 'Gestionale TAS-TO', description: 'Gestionale soccorritori, nucleo TAS Torino' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="it"><body>{children}</body></html>;
}
