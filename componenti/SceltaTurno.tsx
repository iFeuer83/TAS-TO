import Link from 'next/link';
import type { Turno } from '@/lib/dati';
import { dataOra } from '@/lib/tempo';
export default function SceltaTurno({ turni, turno, base }: { turni: Turno[]; turno: Turno; base: string }) {
  return <p className="turni solo-schermo">{turni.map((t, i) => <Link key={t.id} href={`${base}?turno=${t.id}`} aria-current={t.id === turno.id ? 'true' : undefined}>Turno {i + 1}{t.turno_tas && ` (${t.turno_tas})`}<small>{dataOra(t.inizio)}</small></Link>)}</p>;
}
