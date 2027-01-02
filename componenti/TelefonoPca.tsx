'use client';
import { useState } from 'react';
/** Nella scelta si legge il mezzo; nel campo, nelle schede e nelle stampe va solo il numero. */
export default function TelefonoPca({ valore, telefoni, obbligatorio }: { obbligatorio?: boolean; valore: string | null; telefoni: { nome: string; numero: string }[] }) {
  const noto = telefoni.some(t => t.numero === valore);
  const [scelta, setScelta] = useState(!valore ? '' : noto ? valore : 'altro');
  return <div className="largo"><label>Telefono PCA <select value={scelta} required={obbligatorio} onChange={e => setScelta(e.target.value)}><option value="">{obbligatorio ? 'Scegli…' : 'Nessuno'}</option>{telefoni.map(t => <option key={t.numero} value={t.numero}>{t.nome}: {t.numero}</option>)}<option value="altro">Altro numero…</option></select></label>
    {scelta === 'altro' ? <input name="telefono_pca" required={obbligatorio} type="tel" inputMode="tel" aria-label="Altro numero PCA" placeholder="Solo il numero" defaultValue={noto ? '' : valore ?? ''} /> : <input type="hidden" name="telefono_pca" value={scelta} />}</div>;
}
