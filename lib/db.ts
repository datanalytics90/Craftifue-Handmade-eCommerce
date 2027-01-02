import mysql, { type Pool, type PoolConnection, type ResultSetHeader } from 'mysql2/promise';

/*
 * MySQL 8 / MariaDB 10.5+ access. SQL in this project writes "quoted" names and $1, $2 placeholders;
 * the session settings below and `prepare` make that valid MySQL.
 */
const SESSION = [
  // ANSI_QUOTES: "Name" is an identifier. PIPES_AS_CONCAT: || joins text.
  `set session sql_mode = 'ANSI_QUOTES,PIPES_AS_CONCAT,STRICT_TRANS_TABLES,NO_ZERO_IN_DATE,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'`,
  // Stored times are UTC.
  `set session time_zone = '+00:00'`,
  `set session transaction isolation level read committed`,
];
// JSON columns and aliases. MariaDB returns JSON as text, MySQL already parsed.
const JSON_FIELDS = new Set(['items', 'shipping', 'specs', 'media', 'tags']);

/** MySQL 8 may send its password key unencrypted. Accept that only when the server is this machine; elsewhere use ssl in the URL. */
export const onThisMachine = (url: string) => /^(127\.0\.0\.1|localhost|\[::1\])$/.test(new URL(url).hostname);

/** MYSQL_CA holds the provider's certificate (PEM text). With it the connection is encrypted and the certificate checked. */
export const tls = (): { ssl?: { ca: string; rejectUnauthorized: true } } => (process.env.MYSQL_CA ? { ssl: { ca: process.env.MYSQL_CA, rejectUnauthorized: true } } : {});

const store = globalThis as { mysqlPool?: Pool };

export function hasDb() {
  if (process.env.MYSQL_URL) return true;
  // A production build that still has only the old Postgres address must fail, not show the demo shop.
  if (process.env.VERCEL_ENV === 'production' && /^postgres/.test(process.env.DATABASE_URL ?? '')) throw new Error('MYSQL_URL is not set');
  return false;
}

function pool(): Pool {
  if (!process.env.MYSQL_URL) throw new Error('MYSQL_URL is not set');
  if (store.mysqlPool) return store.mysqlPool;
  const made = mysql.createPool({
    uri: process.env.MYSQL_URL, connectionLimit: 3, allowPublicKeyRetrieval: onThisMachine(process.env.MYSQL_URL), ...tls(), charset: 'utf8mb4', timezone: 'Z',
    decimalNumbers: true, stringifyObjects: true,
    // TINYINT(1) is this schema's boolean.
    typeCast: (field, next) => {
      if (field.type !== 'TINY' || field.length !== 1) return next();
      const value = field.string();
      return value === null ? null : value === '1';
    },
  });
  // Queued on the new connection ahead of the caller's first statement.
  made.pool.on('connection', (c) => { for (const sql of SESSION) c.query(sql, (e) => { if (e) c.destroy(); }); });
  return (store.mysqlPool = made);
}

/** Turns $1-style placeholders into ?, repeating a value each time it is referred to. */
export function prepare(sql: string, params: unknown[]): [string, unknown[]] {
  const values: unknown[] = [];
  const text = sql.replace(/\$(\d+)/g, (_, n) => { values.push(params[Number(n) - 1]); return '?'; });
  return [text, values];
}

function parseJson(row: Record<string, unknown>) {
  for (const key in row) {
    const v = row[key];
    if (JSON_FIELDS.has(key) && typeof v === 'string' && /^[[{]/.test(v)) {
      try { row[key] = JSON.parse(v); } catch { /* ordinary text */ }
    }
  }
  return row;
}

export type Db = {
  /** Rows of a select. */
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs a write and returns how many rows it matched or inserted. */
  exec(sql: string, params?: unknown[]): Promise<number>;
};

function on(target: () => Pool | PoolConnection): Db {
  const run = async (sql: string, params: unknown[] = []) => (await target().query(...prepare(sql, params)))[0];
  return {
    async query<T>(sql: string, params?: unknown[]) { return ((await run(sql, params)) as Record<string, unknown>[]).map(parseJson) as T[]; },
    async exec(sql, params) { return ((await run(sql, params)) as ResultSetHeader).affectedRows; },
  };
}

export const { query, exec } = on(pool);

/** Runs `work` in one transaction. */
export async function tx<T>(work: (db: Db) => Promise<T>): Promise<T> {
  const client = await pool().getConnection();
  try {
    await client.query('start transaction');
    const result = await work(on(() => client));
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

/** The error a unique key raises. */
export const isDuplicate = (e: unknown) => (e as { code?: string }).code === 'ER_DUP_ENTRY';
