import 'server-only';
import { createClient, type Client, type InStatement } from '@libsql/client';

let client: Client | undefined;

export function db(): Client {
  if (!client) {
    const url = process.env.TURSO_URL?.trim();
    if (!url) throw new Error('Manca la variabile TURSO_URL');
    client = createClient({ url, authToken: process.env.TURSO_TOKEN?.trim() });
  }
  return client;
}

export async function leggi<T>(sql: string, args: (string | number | null)[] = []): Promise<T[]> {
  const r = await db().execute({ sql, args });
  return r.rows.map(riga => Object.fromEntries(r.columns.map((c, i) => [c, riga[i]]))) as T[];
}

/** Tutte le istruzioni vanno a buon fine insieme, o nessuna. */
export async function scrivi(istruzioni: InStatement[]) {
  return db().batch(istruzioni, 'write');
}
