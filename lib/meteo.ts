import { getMoonIllumination, getMoonTimes, getTimes } from 'suncalc';

/** Soglie degli avvisi, modificabili qui. [attenzione, forte] */
export const SOGLIE = { pioggiaOra: [4, 10], pioggia12h: [30, 60], raffica: [50, 75], caldo: [32, 39], freddo: [-5, -15], neveOra: [1, 3], visibilita: [1000, 200] } as const;
export const ORE_AVVISI = 12;

export type Ora = { t: string; temp: number; percepita: number; pioggia: number; prob: number | null; neve: number; vento: number; raffica: number; visibilita: number | null; codice: number };
export type Avviso = { forte: boolean; icona: string; titolo: string; testo: string };
export type Luogo = { lat: number; lon: number };

const VARIABILI = ['temperature_2m', 'apparent_temperature', 'precipitation', 'precipitation_probability', 'snowfall', 'wind_speed_10m', 'wind_gusts_10m', 'visibility', 'weather_code'];
const memoria = new Map<string, { quando: number; ore: Promise<Ora[]> }>();

/** Le richieste partono dal browser: da Vercel l'indirizzo e' condiviso e i limiti gratuiti si esauriscono. */
export function previsioni({ lat, lon }: Luogo): Promise<Ora[]> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=${VARIABILI.join(',')}&timezone=Europe%2FRome&forecast_days=4`;
  const m = memoria.get(url);
  if (m && Date.now() - m.quando < 15 * 60000) return m.ore;
  const ore = fetch(url, { signal: AbortSignal.timeout(12000) }).then(async r => {
    if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
    const h = (await r.json()).hourly as Record<string, (number | null)[]> & { time: string[] };
    // Pioggia, neve, raffiche e codice si riferiscono all'ora che finisce: si spostano sull'ora che inizia.
    return h.time.slice(0, -1).map((t, i): Ora => ({ t: t.replace('T', ' '), temp: h.temperature_2m[i] ?? NaN, percepita: h.apparent_temperature[i] ?? NaN, pioggia: h.precipitation[i + 1] ?? 0, prob: h.precipitation_probability[i + 1], neve: h.snowfall[i + 1] ?? 0, vento: h.wind_speed_10m[i] ?? NaN, raffica: h.wind_gusts_10m[i + 1] ?? NaN, visibilita: h.visibility[i], codice: h.weather_code[i + 1] ?? 0 }))
      .filter(o => Number.isFinite(o.temp));
  });
  ore.catch(() => memoria.delete(url));
  memoria.set(url, { quando: Date.now(), ore });
  return ore;
}

export function cielo(c: number): [string, string] {
  if (c >= 95) return ['temporale', c >= 96 && c !== 97 ? 'Temporale con grandine' : 'Temporale'];
  if ([56, 57, 66, 67].includes(c)) return ['pioggia', 'Pioggia che gela'];
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return ['neve', 'Neve'];
  if (c >= 80) return ['pioggia', c === 82 ? 'Rovesci violenti' : 'Rovesci'];
  if (c >= 61) return ['pioggia', c === 65 ? 'Pioggia forte' : 'Pioggia'];
  if (c >= 51) return ['pioggia', 'Pioviggine'];
  if (c >= 45) return ['nebbia', 'Nebbia'];
  return c >= 3 ? ['nuvola', 'Coperto'] : c === 2 ? ['variabile', 'Variabile'] : ['sole', 'Sereno'];
}

const ora = (o: Ora) => o.t.slice(11);
/** Avvisi sulle prossime ore, dal piu' serio. */
export function avvisi(tutte: Ora[], adesso: string): Avviso[] {
  const ore = daOra(tutte, adesso).slice(0, ORE_AVVISI);
  if (!ore.length) return [];
  const r: Avviso[] = [];
  const quando = (f: (o: Ora) => boolean) => { const p = ore.find(f)!; return p === ore[0] ? 'già in quest\'ora' : `dalle ${ora(p)}`; };
  const max = (k: 'pioggia' | 'raffica' | 'percepita' | 'neve') => Math.max(...ore.map(o => o[k]));
  const S = SOGLIE;
  const temporale = (o: Ora) => o.codice >= 95, gelo = (o: Ora) => [56, 57, 66, 67].includes(o.codice);
  if (ore.some(temporale)) r.push({ forte: true, icona: 'temporale', titolo: 'Temporali', testo: `${quando(temporale)}. Rischio fulmini: valuta il rientro da creste, alberi isolati e corsi d'acqua.` });
  if (ore.some(gelo)) r.push({ forte: true, icona: 'pioggia', titolo: 'Pioggia che gela', testo: `${quando(gelo)}. Terreno e strade scivolosi.` });
  const somma = ore.reduce((a, o) => a + o.pioggia, 0), picco = max('pioggia');
  if (picco >= S.pioggiaOra[0] || somma >= S.pioggia12h[0]) r.push({ forte: picco >= S.pioggiaOra[1] || somma >= S.pioggia12h[1], icona: 'pioggia', titolo: 'Pioggia intensa', testo: `${quando(o => o.pioggia >= Math.min(S.pioggiaOra[0], picco))}, fino a ${picco.toFixed(1)} mm in un'ora e ${Math.round(somma)} mm in ${ore.length} ore. Attenzione a rii, forre e versanti.` });
  else { const piove = (o: Ora) => o.pioggia >= 0.3 && (o.prob ?? 100) >= 50; if (ore.some(piove)) r.push({ forte: false, icona: 'pioggia', titolo: 'Pioggia prevista', testo: `${quando(piove)}, circa ${somma.toFixed(1)} mm in ${ore.length} ore.` }); }
  if (max('neve') >= S.neveOra[0]) r.push({ forte: max('neve') >= S.neveOra[1], icona: 'neve', titolo: 'Neve', testo: `${quando(o => o.neve >= S.neveOra[0])}, fino a ${max('neve').toFixed(1)} cm in un'ora.` });
  if (max('raffica') >= S.raffica[0]) r.push({ forte: max('raffica') >= S.raffica[1], icona: 'vento', titolo: 'Vento forte', testo: `raffiche fino a ${Math.round(max('raffica'))} km/h, ${quando(o => o.raffica >= S.raffica[0])}. Attenzione a droni, elicottero e caduta rami.` });
  if (max('percepita') >= S.caldo[0]) r.push({ forte: max('percepita') >= S.caldo[1], icona: 'caldo', titolo: 'Caldo', testo: `percepiti fino a ${Math.round(max('percepita'))} °C, ${quando(o => o.percepita >= S.caldo[0])}. Acqua, pause all'ombra e turni più brevi, anche per i cani.` });
  const minima = Math.min(...ore.map(o => o.percepita));
  if (minima <= S.freddo[0]) r.push({ forte: minima <= S.freddo[1], icona: 'freddo', titolo: 'Freddo', testo: `percepiti fino a ${Math.round(minima)} °C, ${quando(o => o.percepita <= S.freddo[0])}. Rischio ipotermia, anche per la persona cercata.` });
  const vis = Math.min(...ore.map(o => o.visibilita ?? Infinity)), nebbia = (o: Ora) => (o.visibilita ?? Infinity) < S.visibilita[0]
    // Il codice "nebbia" da solo non basta se la visibilita' prevista e' buona: a volte i due dati si contraddicono.
    || ((o.codice === 45 || o.codice === 48) && (o.visibilita ?? 0) < 5000);
  if (ore.some(nebbia)) r.push({ forte: vis < S.visibilita[1], icona: 'nebbia', titolo: 'Scarsa visibilità', testo: `${quando(nebbia)}${vis < Infinity ? `, minima prevista ${Math.round(vis / 10) * 10} m` : ''}.` });
  return r.sort((a, b) => Number(b.forte) - Number(a.forte));
}
export const daOra = (ore: Ora[], adesso: string) => ore.filter(o => o.t >= `${adesso.slice(0, 13)}:00`);

const hm = (d?: Date | null) => (d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' }) : '–');
export function luce(giorno: string, { lat, lon }: Luogo) {
  const d = new Date(`${giorno}T12:00:00+01:00`), s = getTimes(d, lat, lon), l = getMoonTimes(d, lat, lon) as { rise?: Date | null; set?: Date | null }, m = getMoonIllumination(d);
  return { primaLuce: hm(s.dawn), alba: hm(s.sunrise), tramonto: hm(s.sunset), ultimaLuce: hm(s.dusk), luna: { sorge: hm(l.rise), tramonta: hm(l.set), percento: Math.round(m.fraction * 100), crescente: m.phase < 0.5 } };
}
/** Avviso quando manca poco al buio, o e' gia' buio, con squadre ancora fuori. */
export function avvisoBuio(adesso: string, luogo: Luogo, fuori: number): Avviso | null {
  if (!fuori) return null;
  const l = luce(adesso.slice(0, 10), luogo), minuti = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5)), qui = minuti(adesso.slice(11));
  const squadre = fuori === 1 ? '1 squadra ancora fuori' : `${fuori} squadre ancora fuori`;
  if (qui >= minuti(l.ultimaLuce) || qui < minuti(l.primaLuce)) return { forte: true, icona: 'luna', titolo: 'È buio', testo: `${squadre}. Prima luce alle ${l.primaLuce}.` };
  const manca = minuti(l.ultimaLuce) - qui;
  return manca <= 90 ? { forte: manca <= 45, icona: 'luna', titolo: `Buio tra ${manca} minuti`, testo: `${squadre}. Tramonto alle ${l.tramonto}, ultima luce alle ${l.ultimaLuce}.` } : null;
}

/* ---------- Meteo nel messaggio Telegram ---------- */

/** Resta nel testo finche' le previsioni non arrivano: chi legge non deve credere che non ci siano avvisi. */
export const METEO_IGNOTO = 'Meteo: previsioni non disponibili, avvisi non verificati';
/** Gli avvisi se ce ne sono, altrimenti la previsione. Sono calcolati dall'app: non sono allerte ufficiali. */
export function testoMeteo(tutte: Ora[], adesso: string): string {
  const ore = daOra(tutte, adesso).slice(0, ORE_AVVISI);
  if (ore.length < ORE_AVVISI || ore.some(o => ![o.percepita, o.vento, o.raffica].every(Number.isFinite))) return METEO_IGNOTO;
  const lista = avvisi(tutte, adesso);
  // Nel gruppo basta il dato: i consigli che seguono il primo punto restano nel gestionale.
  if (lista.length) return [`⚠️ Avvisi meteo, prossime ${ORE_AVVISI} ore (da previsioni Open-Meteo, non allerta ufficiale):`, ...lista.map(a => `• ${a.titolo}: ${a.testo.split(/\.(?: |$)/)[0]}`)].join('\n');
  const ora = cielo(ore[0].codice)[1], peggiore = cielo(Math.max(...ore.map(o => o.codice)))[1], t = ore.map(o => Math.round(o.temp));
  return `Meteo, prossime ${ORE_AVVISI} ore (Open-Meteo): ${ora.toLowerCase()}${peggiore === ora ? '' : `, poi ${peggiore.toLowerCase()}`}, da ${Math.min(...t)} a ${Math.max(...t)} °C, raffiche fino a ${Math.round(Math.max(...ore.map(o => o.raffica)))} km/h`;
}
/** Alba e tramonto di oggi; quando e' gia' buio, quelli di domani. */
export function testoLuce(adesso: string, luogo: Luogo): string {
  const oggi = adesso.slice(0, 10), l = luce(oggi, luogo), passato = adesso.slice(11, 16) > l.ultimaLuce;
  const g = passato ? luce(new Date(Date.parse(`${oggi}T12:00:00Z`) + 86400000).toISOString().slice(0, 10), luogo) : l;
  return `${passato ? 'Domani: alba' : 'Alba'} ${g.alba}, tramonto ${g.tramonto}, ultima luce ${g.ultimaLuce}`;
}
