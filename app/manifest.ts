import type { MetadataRoute } from 'next';
/** Permette di salvare il gestionale nella schermata Home e di aprirlo a tutto schermo. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gestionale TAS-TO', short_name: 'TAS-TO', description: 'Gestionale soccorritori, nucleo TAS Torino', lang: 'it',
    start_url: '/', scope: '/', display: 'standalone', background_color: '#eef0ee', theme_color: '#1c2126',
    icons: [
      { src: '/icona-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icona-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icona-piena-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ]
  };
}
