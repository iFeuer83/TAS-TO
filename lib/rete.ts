/** Controlla che l'app sia davvero raggiungibile: il browser da solo non sempre se ne accorge. */
export async function collegato() {
  try { return (await fetch(`/icon.png?t=${Date.now()}`, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5000) })).ok; } catch { return false; }
}
