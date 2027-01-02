import type { ReactNode } from 'react';
const R = '#c8202c', N = '#20262b', A = '#f28518', G = '#ffd23f', B = '#2b7bbf', C = '#bfe3f5', V = '#2f8f57', S = '#98a4ab', W = '#fff', P = '#f2c39b', M = '#a5683a';
const linea = (stroke: string, w = 3) => ({ fill: 'none', stroke, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const;
const onde = <path d="M4 41q5-5 10 0t10 0 10 0 10 0" {...linea(B)} />;

const DISEGNI: Record<string, ReactNode> = {
  ucl: <><path d="M9 13V5M5.5 7.5a5 5 0 0 1 7 0" {...linea(N, 2)} /><rect x="2" y="12" width="30" height="22" rx="2.5" fill={R} /><path d="M32 17h6.5c1 0 1.8.4 2.4 1.200L46 26v8H32z" fill={R} /><path d="M34.5 20h3.700l4 6h-7.700z" fill={C} /><rect x="2" y="26.5" width="44" height="3" fill={G} /><rect x="33" y="13" width="6" height="4" rx="1.5" fill={B} className="faro" /><text x="17" y="24" textAnchor="middle" fontSize="10" fontWeight="800" fontFamily="Arial,sans-serif" fill={W}>UCL</text><circle cx="11" cy="35" r="5" fill={N} /><circle cx="11" cy="35" r="2" fill={S} /><circle cx="37" cy="35" r="5" fill={N} /><circle cx="37" cy="35" r="2" fill={S} /></>,
  cane: <><path d="M9 5l10 7h10l10-7 1.5 18C40.5 34 33 43 24 43S7.5 34 7.5 23z" fill={M} /><path d="M12 11l5 3.5-5 6zM36 11l-5 3.5 5 6z" fill={N} /><path d="M24 14c3 0 4 5 5.5 10 1 3 3.5 4 3.5 8 0 5-4 8.5-9 8.500S15 37 15 32c0-4 2.5-5 3.5-8C20 19 21 14 24 14z" fill="#f3ddc4" /><circle cx="16.5" cy="23" r="2.3" fill={N} /><circle cx="31.5" cy="23" r="2.3" fill={N} /><path d="M20 28.500h8c0 3-2 4.5-4 4.500s-4-1.5-4-4.500z" fill={N} /><path d="M21.5 35.500h5V39a2.5 2.5 0 0 1-5 0z" fill="#e8606b" /></>,
  drone: <><path d="M10 14l10 8M38 14l-10 8" {...linea(N, 3.5)} /><path d="M18 28l-5 9h-3M30 28l5 9h3" {...linea(N, 2.5)} /><ellipse cx="10" cy="11" rx="9" ry="2.3" fill={S} /><ellipse cx="38" cy="11" rx="9" ry="2.3" fill={S} /><rect x="8" y="11" width="4" height="6" rx="1" fill={R} /><rect x="36" y="11" width="4" height="6" rx="1" fill={R} /><rect x="15" y="18" width="18" height="12" rx="5" fill={R} /><rect x="19" y="21" width="10" height="2.5" rx="1.2" fill={G} /><circle cx="24" cy="32" r="5" fill={N} /><circle cx="24" cy="32" r="2.4" fill={C} /></>,
  maschera: <><path d="M42 6v22c0 9-5 13-14 13" {...linea(A, 4)} /><path d="M4 15a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v9c0 6-4 10-9 10-4.5 0-5-5-8-5s-3.5 5-8 5c-5 0-9-4-9-10z" fill={N} /><path d="M8 17a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v7c0 3.5-2 6-5 6s-4-5-8-5-5 5-8 5-5-2.5-5-6z" fill={C} /><path d="M12 24l6-7M17 24l4-5" {...linea(W, 2)} /><circle cx="8" cy="40" r="2.5" fill={B} /><circle cx="15" cy="43" r="1.7" fill={B} /></>,
  elicottero: <><path d="M4 8h38M22 8v8" {...linea(N, 2.5)} /><path d="M6 25c0-6 6-10 14-10h7c4 0 6 3 8 6l9-1v5l-9 2c-2 5-6 7-12 7h-6C10 34 6 31 6 25z" fill={R} /><path d="M9 24c1-4 5-6 10-6v6z" fill={C} /><path d="M20 27h13" {...linea(G, 2.5)} /><path d="M9 40h25M15 34v6M27 34v6" {...linea(N, 2.5)} /><circle cx="43" cy="20" r="4" {...linea(S, 2)} /></>,
  moschettone: <><path d="M24 30c-9 0-13 4-13 13M24 30c7 0 9 6 9 13" {...linea(A, 4)} /><rect x="14" y="5" width="20" height="30" rx="10" {...linea(S, 5)} /><path d="M34 13v13" {...linea(R, 5)} /></>,
  salvagente: <><circle cx="24" cy="21" r="13" {...linea(W, 9)} /><circle cx="24" cy="21" r="13" fill="none" stroke={R} strokeWidth="9" strokeDasharray="10.210 10.210" /><circle cx="24" cy="21" r="17.5" {...linea(N, 1)} /><circle cx="24" cy="21" r="8.5" {...linea(N, 1)} />{onde}</>,
  gommone: <><circle cx="21" cy="11" r="5.5" fill={P} /><path d="M15 11a6 6 0 0 1 12 0z" fill={R} /><path d="M14 27c0-7 3-9 7-9s7 2 7 9z" fill={G} /><path d="M33 9L22 31" {...linea(M, 2.5)} /><path d="M3 25h35l7-5v6c0 6-4 9-10 9H13C7 35 3 31 3 25z" fill={A} /><path d="M9 30h27" {...linea(N, 2)} />{onde}</>,
  ancora: <><circle cx="24" cy="9" r="4.5" {...linea(B, 4)} /><path d="M24 14v28M15 20h18M7 28c1 9 8 14 17 14s16-5 17-14M7 28l-2 6M7 28l6 4M41 28l2 6M41 28l-6 4" {...linea(B, 4)} /></>,
  soccorritore: <><path d="M6 44c0-11 7-16 18-16s18 5 18 16z" fill={A} /><path d="M16 29.500V44M32 29.500V44" {...linea(G, 3.5)} /><path d="M7 39h34" {...linea(W, 2.5)} /><circle cx="24" cy="19" r="9" fill={P} /><path d="M13 17a11 11 0 0 1 22 0z" fill={R} /><rect x="11" y="15.5" width="26" height="3.5" rx="1.7" fill={R} /><circle cx="24" cy="11" r="3" fill={G} /><path d="M20 24q4 3 8 0" {...linea(N, 1.5)} /></>,
  mappa: <><path d="M4 12l13-5 14 5 13-5v30l-13 5-14-5-13 5z" fill="#dcefd8" /><path d="M17 7v30M31 12v30" {...linea(V, 2)} /><path d="M8 33q6-10 12-6t14-4" {...linea(B, 2.5)} /><path d="M32 6a8 8 0 0 1 8 8c0 6-8 14-8 14s-8-8-8-14a8 8 0 0 1 8-8z" fill={R} /><circle cx="32" cy="14" r="3" fill={W} /></>,
  antenna: <><path d="M24 18L15 44M24 18l9 26M18.5 34h11" {...linea(N)} /><circle cx="24" cy="15" r="4" fill={R} /><path d="M16 23a11 11 0 0 1 0-16M32 23a11 11 0 0 0 0-16M10 28a19 19 0 0 1 0-26M38 28a19 19 0 0 0 0-26" {...linea(B, 2.5)} /></>,
  casco: <><path d="M7 30C7 18 14 9 24 9s17 9 17 21z" fill={N} /><path d="M20 9h8v21h-8z" fill={G} /><rect x="3" y="28" width="42" height="7" rx="3.5" fill={N} /><path d="M24 14l6 3v5c0 4-3 6-6 7-3-1-6-3-6-7v-5z" fill={R} /></>,
  escavatore: <><path d="M20 25L29 8l11 9" {...linea(A, 4.5)} /><path d="M40 17l-1 11" {...linea(A, 4)} /><path d="M33 27h11c1 6-2 10-6 10-3 0-5-2-5-4l3-1z" fill={N} /><path d="M3 21h9v-9h10l3 9v14H3z" fill={A} /><path d="M14.500 14.500h6l2 7h-8z" fill={C} /><path d="M3 27h22" {...linea(R, 2.5)} /><rect x="1" y="34" width="28" height="10" rx="5" fill={N} /><circle cx="7" cy="39" r="2.5" fill={S} /><circle cx="15" cy="39" r="2.5" fill={S} /><circle cx="23" cy="39" r="2.5" fill={S} /></>,
  cellulare: <><rect x="11" y="3" width="22" height="42" rx="4.5" fill={N} /><rect x="14" y="9" width="16" height="27" rx="1" fill={C} /><path d="M19 6h6" {...linea(S, 2)} /><circle cx="22" cy="40.5" r="2.2" fill={S} /><path d="M22 14a6 6 0 0 1 6 6c0 4-6 11-6 11s-6-7-6-11a6 6 0 0 1 6-6z" fill={R} /><circle cx="22" cy="20" r="2.3" fill={W} /><path d="M37 17a10 10 0 0 1 0 12M41 13a16 16 0 0 1 0 20M7 17a10 10 0 0 0 0 12" {...linea(B, 2.5)} /></>,
  gruppo: <><circle cx="14" cy="17" r="6" fill={P} /><path d="M7 16a7 7 0 0 1 14 0z" fill={B} /><path d="M2 38c0-9 5-13 12-13s12 4 12 13z" fill={B} /><circle cx="33" cy="15" r="7" fill={P} /><path d="M25 14a8 8 0 0 1 16 0z" fill={R} /><path d="M19 41c0-11 6-16 14-16s14 5 14 16z" fill={A} /></>,
  civile: <><rect x="9" y="22" width="30" height="21" rx="7" fill={M} /><path d="M9 44c0-11 6-16 15-16s15 5 15 16z" fill={V} /><path d="M17 29v15M31 29v15" {...linea(M, 3.5)} /><path d="M20 28l4 5 4-5z" fill={W} /><circle cx="24" cy="18" r="9" fill={P} /><path d="M14.5 18C13 9 18 6 24 6s11 3 9.5 12c-1-4-3-5.5-5-6-4 2-8 2-11 1-1.5 1-2.5 3-3 5z" fill="#5b3a24" /><path d="M20.5 22.5q3.5 2.5 7 0" {...linea(N, 1.5)} /></>,
  sole: <><circle cx="24" cy="24" r="10" fill={G} /><path d="M24 4v5M24 39v5M4 24h5M39 24h5M10 10l3.5 3.5M34.5 34.5L38 38M38 10l-3.5 3.5M13.5 34.5L10 38" {...linea(A, 3.5)} /></>,
  alba: <><path d="M12 34a12 12 0 0 1 24 0z" fill="#fff1a8" /><path d="M3 35h42M24 15V4M19 9l5-5 5 5M9 20l3 3M39 20l-3 3" {...linea('#fff1a8', 3.5)} /></>,
  tramonto: <><path d="M12 34a12 12 0 0 1 24 0z" fill="#ff9d3c" /><path d="M3 35h42M24 4v11M19 10l5 5 5-5M9 20l3 3M39 20l-3 3" {...linea('#ff9d3c', 3.5)} /></>,
  variabile: <><circle cx="17" cy="17" r="9" fill={G} /><path d="M17 2v3M2 17h3M6.5 6.5l2 2M27.5 6.5l-2 2" {...linea(A)} /><path d="M14 40a8 8 0 0 1 0-16 11 11 0 0 1 21-2 9 9 0 0 1 1 18z" fill={S} /></>,
  nuvola: <path d="M12 38a10 10 0 0 1 0-20 13 13 0 0 1 25-2 11 11 0 0 1 0 22z" fill={S} />,
  pioggia: <><path d="M12 28a9 9 0 0 1 0-18 12 12 0 0 1 23-2 10 10 0 0 1 1 20z" fill={S} /><path d="M14 33l-3 9M24 33l-3 9M34 33l-3 9" {...linea(B, 3.5)} /></>,
  temporale: <><path d="M12 28a9 9 0 0 1 0-18 12 12 0 0 1 23-2 10 10 0 0 1 1 20z" fill="#5f6b74" /><path d="M26 21l-10 13h7l-3 11 12-15h-7l4-9z" fill={G} stroke={A} strokeWidth="1.5" strokeLinejoin="round" /></>,
  neve: <><path d="M12 28a9 9 0 0 1 0-18 12 12 0 0 1 23-2 10 10 0 0 1 1 20z" fill={S} /><g fill={B}><circle cx="13" cy="35" r="2.5" /><circle cx="24" cy="35" r="2.5" /><circle cx="35" cy="35" r="2.5" /><circle cx="18" cy="42" r="2.5" /><circle cx="30" cy="42" r="2.5" /></g></>,
  nebbia: <path d="M8 14h28M12 22h32M4 30h30M12 38h28" {...linea(S, 4.5)} />,
  vento: <path d="M4 18h24a6 6 0 1 0-6-6M4 26h34a6 6 0 1 1-6 6M4 34h16a5 5 0 1 1-5 5" {...linea(B, 3.5)} />,
  caldo: <><path d="M18 8a5 5 0 0 1 10 0v20a9 9 0 1 1-10 0z" fill={W} stroke={N} strokeWidth="2.5" /><circle cx="23" cy="35" r="5.5" fill={A} /><path d="M23 35V11" {...linea(A, 4)} /><path d="M35 10h6M35 18h6M35 26h6" {...linea(N, 2.5)} /></>,
  freddo: <path d="M24 4v40M7 14l34 20M41 14L7 34M19 8l5 5 5-5M19 40l5-5 5 5M7 21l6-3-1-7M41 27l-6 3 1 7M41 21l-6-3 1-7M7 27l6 3-1 7" {...linea(B)} />,
  luna: <><path d="M30 5a19 19 0 1 0 13 27A16 16 0 0 1 30 5z" fill="#4a5a8a" /><circle cx="38" cy="12" r="2" fill={A} /><circle cx="43" cy="21" r="1.5" fill={A} /></>,
  aereo: <><circle cx="24" cy="24" r="21" fill="#2a9fd8" /><path d="M10 23l26-11-5 25-8-6-5 5v-8l13-12-16 10z" fill="#fff" /></>,
  stampante: <><rect x="13" y="4" width="22" height="14" fill={W} stroke={N} strokeWidth="2.5" /><rect x="4" y="16" width="40" height="18" rx="4" fill={N} /><circle cx="37" cy="22" r="2.5" fill={G} /><rect x="13" y="28" width="22" height="16" fill={W} stroke={N} strokeWidth="2.5" /><path d="M18 34h12M18 39h8" {...linea(S, 2.5)} /></>,
  registro: <><rect x="8" y="4" width="33" height="40" rx="3" fill={B} /><rect x="14" y="8" width="23" height="32" fill={W} /><path d="M18 15h15M18 22h15M18 29h9" {...linea(S, 2.5)} /><path d="M5 12h7M5 20h7M5 28h7M5 36h7" {...linea(N, 2.5)} /><path d="M27 36l11-13 4 3.5-11 13-5 1.5z" fill={A} /></>,
  scarpone: <><path d="M12 5h15v15c0 4 4 5 9 6 6 1 9 4 9 9H8c0-7 4-10 4-16z" fill={M} /><path d="M12 5h15v5H12z" fill={G} /><path d="M27 15h-6M28 20h-6M31 24l-5 2" {...linea(W, 2)} /><path d="M7 35h39v4a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z" fill={N} /></>,
  orologio: <><rect x="20" y="2" width="8" height="5" rx="1.5" fill={N} /><circle cx="24" cy="26" r="18" fill={A} /><circle cx="24" cy="26" r="13" fill={W} /><path d="M24 17v9l6 4" {...linea(N, 3.5)} /></>,
  sede: <><path d="M3 21L24 6l21 15z" fill={R} /><rect x="7" y="21" width="34" height="21" fill="#ead9c4" /><rect x="11" y="27" width="16" height="15" fill={R} /><path d="M11 32h16M11 37h16" {...linea(W, 1.5)} /><rect x="31" y="27" width="6" height="7" fill={C} /></>,
  attenzione: <><path d="M21 7a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5H7a3.5 3.5 0 0 1-3-5z" fill={G} /><path d="M24 17v12" {...linea(N, 4.5)} /><circle cx="24" cy="36" r="2.7" fill={N} /></>,
  Z: <><path d="M8 14l17-8 16 11-5 22-23 2z" fill="#ffe0bd" stroke={A} strokeWidth="3.5" strokeLinejoin="round" strokeDasharray="6 4" /></>,
  L: <><path d="M7 39l9-17 13 7L41 8" {...linea(A, 4)} /><circle cx="7" cy="39" r="4" fill={N} /><circle cx="16" cy="22" r="4" fill={N} /><circle cx="29" cy="29" r="4" fill={N} /><circle cx="41" cy="8" r="4" fill={N} /></>,
  P: <><ellipse cx="24" cy="43" rx="9" ry="2.5" fill={S} /><path d="M24 4a14 14 0 0 1 14 14c0 10-14 25-14 25S10 28 10 18A14 14 0 0 1 24 4z" fill={A} /><circle cx="24" cy="18" r="5.5" fill={W} /></>
};

/** Dalla sigla di squadra o dalla specializzazione al disegno. */
const VOCI: Record<string, string> = {
  SA: 'salvagente', PORTO: 'ancora', SAPR: 'drone', SMZ: 'maschera', FLU: 'gommone', SAF: 'moschettone', ELI: 'elicottero', CINO: 'cane', SAR: 'soccorritore',
  'UNITÀ SAR': 'soccorritore', PORTUALI: 'ancora', TLC: 'antenna', 'TAS 1': 'mappa', 'TAS 2': 'mappa', 'DTS / ROS': 'casco', GOS: 'escavatore', 'SOCCORSO NEVE': 'freddo', 'MOBILE SAR': 'cellulare', RECS: 'casco', AIB: 'casco', ALTRI: 'civile',
  SOMMOZZATORI: 'maschera', FLUVIALI: 'gommone', ELICOTTERO: 'elicottero', CINOFILI: 'cane'
};
export default function Icona({ di, lato = 28 }: { di?: string | null; lato?: number }) {
  if (!di) return null;
  const d = DISEGNI[di] ?? DISEGNI[VOCI[di.toUpperCase().replace(/ VVF$/, '')]];
  return d ? <svg className="icona" viewBox="0 0 48 48" width={lato} height={lato} aria-hidden="true">{d}</svg> : null;
}
/** Figura intera: piedi nel punto (x, y). */
function Figura({ x, y, tuta, casco, scala = 1, mani = false, children }: { x: number; y: number; tuta: string; casco: string; scala?: number; mani?: boolean; children?: ReactNode }) {
  return <g transform={`translate(${x} ${y}) scale(${scala})`}>
    <path d="M-6-22L-8 0M6-22L8 0" {...linea(N, 7)} /><path d="M-11 1h7M4 1h7" {...linea(N, 4)} />
    <path d="M-10-44q10-5 20 0l-1 23h-18z" fill={tuta} /><path d="M-10-29h20" {...linea(tuta === G ? N : G, 3)} />{!mani && <path d="M-9-42l-6 17M9-42l6 17" {...linea(tuta, 5)} />}
    <circle cy="-52" r="7.5" fill={P} /><path d="M-9-53a9 9 0 0 1 18 0z" fill={casco} />{children}
  </g>;
}
/** Un operatore per specialita', piu' il disperso che chiede aiuto. */
function Squadra() {
  return <>
    <path d="M150 196q40-14 90-4t80 14q-60 12-120 6t-50-16z" fill="#8fc8dd" />
    <g transform="translate(176 164)"><svg width="62" height="62" viewBox="0 0 48 48">{DISEGNI.gommone}</svg></g>
    <Figura x={275} y={204} tuta={N} casco={N}><path d="M-8-55h16v7H-8z" fill={C} stroke={N} strokeWidth="1.5" /><path d="M13-42v17" {...linea(A, 6)} /><path d="M-8 1h-8M8 1h8" {...linea(A, 4)} /></Figura>
    <Figura x={436} y={212} tuta={V} casco={R}><path d="M-19-31l12-4 14 4 12-4v18l-12 4-14-4-12 4z" fill="#f4ead2" stroke={N} strokeWidth="1.5" /><path d="M-13-24q9 8 17-2t9 3" {...linea(R, 2)} /></Figura>
    <Figura x={836} y={196} tuta={G} casco={N} scala={1.1} mani>
      <path d="M-9-42l-6 17M9-42L17-32 25-30" {...linea('#d9a400', 5)} />
      <path d="M21-37l-3-12M35-37l3-12" {...linea(N, 1.8)} /><rect x="17" y="-38" width="22" height="13" rx="4" fill="#5f6b74" stroke={N} strokeWidth="1.5" />
      <rect x="23" y="-35" width="10" height="6" rx="1" fill={C} /><circle cx="20.5" cy="-32" r="1.6" fill={R} /><circle cx="35.5" cy="-32" r="1.6" fill={R} /><circle cx="25" cy="-28" r="3.3" fill={P} />
    </Figura>
    <Figura x={930} y={201} tuta={R} casco={W}><path d="M-9-28h18M-6-28l-3 8M6-28l3 8" {...linea(N, 2.5)} />{[0, 3.5, 7].map(d => <ellipse key={d} cx={1 - d / 3} cy={-33} rx={8 + d / 2} ry={13 + d / 2} transform="rotate(38 0 -33)" {...linea(d === 3.5 ? '#c98a00' : G, 2.5)} />)}<circle cx="9" cy="-25" r="3" {...linea(S, 2)} /></Figura>
    <path d="M706 118q22-7 48 0l-6 9h-36z" fill="#7d8f97" />
    <Figura x={730} y={118} tuta="#7a4fa3" casco="#5b3a24" scala={0.85}><path d="M-9-42l-12-20M9-42l12-20" {...linea("#7a4fa3", 5)} /><circle cx="-21" cy="-63" r="3.5" fill={P} /><circle cx="21" cy="-63" r="3.5" fill={P} /><circle cy="-49" r="2.2" fill={N} /></Figura>
    <path d="M714 27h62a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6h-38l-7 9-1-9h-16a6 6 0 0 1-6-6V33a6 6 0 0 1 6-6z" fill={W} stroke={R} strokeWidth="2.5" />
    <text x="745" y="46" textAnchor="middle" fontSize="18" fontWeight="800" fontFamily="Arial,sans-serif" fill={R}>HELP!</text>
  </>;
}
/** Paesaggio con l'UCL al campo base. */
export function Scena({ senzaVoli = false }: { senzaVoli?: boolean }) {
  const posa = (di: string, x: number, y: number, l: number) => <svg x={x} y={y} width={l} height={l} viewBox="0 0 48 48">{DISEGNI[di]}</svg>;
  return <svg className="scena" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <rect width="1200" height="220" fill="#d5e8ee" /><circle cx="985" cy="62" r="30" fill="#ffe08a" />
    <path d="M0 150L130 60l90 60L370 20l150 110L640 60l140 90L930 50l120 80 150-60v150H0z" fill="#a9c3cb" /><path d="M370 20l45 33-26-3-17 14-14-17-20 8zM930 50l36 24-20-1-16 11-15-15-14 4z" fill="#fff" />
    <path d="M0 170q150-60 320-10t330-10 300 5 250-25v90H0z" fill="#6f9a7d" />
    <g fill="#37644a">{[60, 95, 128, 700, 735, 1080, 1115, 1148].map((x, i) => <path key={x} d={`M${x} ${178 - (i % 3) * 5}l-15 0 11-20h-7l11-20 11 20h-7l11 20z`} />)}</g>
    <path d="M0 200q300-30 600-8t600-8v36H0z" fill="#3f6b4d" />
    {senzaVoli && <Squadra />}{posa('ucl', 455, 88, 118)}{posa('soccorritore', 610, 137, 58)}{posa('cane', 672, 152, 42)}{!senzaVoli && <>{posa('drone', 800, 34, 62)}{posa('elicottero', 215, 28, 66)}</>}
  </svg>;
}
