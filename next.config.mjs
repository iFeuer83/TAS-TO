// Versione = momento della pubblicazione (ora italiana): cresce da sola a ogni deploy.
const p = Object.fromEntries(new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
const sigla = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 7);

export default {
  env: { VERSIONE: `${p.year}.${p.month}.${p.day}-${p.hour}${p.minute}${sigla ? ` (${sigla})` : ''}` },
  serverExternalPackages: ['@libsql/client', 'libsql'],
  async headers() {
    return [{ source: '/:p*', headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
      { key: 'Referrer-Policy', value: 'same-origin' }
    ] }];
  }
};
