'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';

/** I tasti di stampa compaiono solo sui documenti aperti dalla sezione Stampe (?stampa=1). */
export default function Stampa() {
  const { id } = useParams<{ id: string }>(), q = useSearchParams();
  if (!q.get('stampa')) return null;
  const turno = q.get('turno');
  return <><button className="primario" onClick={() => window.print()}>Stampa</button> <Link className="bottone" href={`/ricerca/${id}/stampe${turno ? `?turno=${turno}` : ''}`}>Torna alle stampe</Link></>;
}
