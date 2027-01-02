import { TURNI_TAS } from '@/lib/esito';
export default function TurnoTas({ valore }: { valore?: string | null }) {
  return <label>Turno in servizio <select name="turno_tas" defaultValue={valore && TURNI_TAS.includes(valore) ? valore : ''} required><option value="">Scegli…</option>{TURNI_TAS.map(t => <option key={t}>{t}</option>)}</select></label>;
}
