import { Pool, types } from 'pg';

// Timestamps in this schema are "without time zone" and hold UTC.
types.setTypeParser(1114, (s) => new Date(s.replace(' ', 'T') + 'Z'));

const store = globalThis as { pgPool?: Pool };
export const hasDb = () => Boolean(process.env.DATABASE_URL);

export function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  return (store.pgPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3 }));
}

export async function query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool().query(sql, params)).rows as T[];
}
