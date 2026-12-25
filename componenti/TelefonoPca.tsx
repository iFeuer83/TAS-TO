'use client';
import { useState } from 'react';
export default function TelefonoPca({ valore, telefoni }: { valore: string | null; telefoni: { nome: string; numero: string }[] }) {
  const voci = telefoni.map(t => `${t.nome}, ${t.numero}`);
  const [scelta, setScelta] = useState(!valore ? '' : voci.includes(valore) ? valore : 'altro');
  return <div className="largo"><label>Telefono PCA <select value={scelta} onChange={e => setScelta(e.target.value)}><option value="">Nessuno</option>{voci.map(v => <option key={v}>{v}</option>)}<option value="altro">Altro numero…</option></select></label>
    {scelta === 'altro' ? <input name="telefono_pca" aria-label="Altro numero PCA" placeholder="Scrivi il numero" defaultValue={valore && !voci.includes(valore) ? valore : ''} /> : <input type="hidden" name="telefono_pca" value={scelta} />}</div>;
}
