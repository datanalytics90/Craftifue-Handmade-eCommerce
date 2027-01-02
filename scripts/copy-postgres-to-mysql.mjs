// Copies every row from the Postgres database into an empty MySQL database, then compares them.
// It only reads from Postgres.
// Run: DATABASE_URL=postgres://... MYSQL_URL=mysql://... node scripts/copy-postgres-to-mysql.mjs
import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';
import pg from 'pg';

const { DATABASE_URL, MYSQL_URL } = process.env;
if (!DATABASE_URL || !MYSQL_URL) throw new Error('Set DATABASE_URL (Postgres, source) and MYSQL_URL (MySQL, target).');

// Stored times are UTC; a plain date stays the text it is.
pg.types.setTypeParser(1114, (s) => new Date(s.replace(' ', 'T') + 'Z'));
pg.types.setTypeParser(1082, (s) => s);

const schema = readFileSync(new URL('../db/mysql/schema.sql', import.meta.url), 'utf8');
// Order in the file: parents before children.
const tables = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS "(\w+)"/g)].map((m) => m[1]);

const source = new pg.Client({ connectionString: DATABASE_URL });
const target = await mysql.createConnection({ uri: MYSQL_URL, charset: 'utf8mb4', timezone: 'Z', multipleStatements: true, ...(process.env.MYSQL_CA && { ssl: { ca: process.env.MYSQL_CA, rejectUnauthorized: true } }), allowPublicKeyRetrieval: /^(127\.0\.0\.1|localhost|\[::1\])$/.test(new URL(MYSQL_URL).hostname) });
await source.connect();
try {
  // One snapshot, so rows written during the copy cannot leave children without parents.
  await source.query('begin isolation level repeatable read read only');
  await target.query(schema);
  await target.query("set session sql_mode = 'ANSI_QUOTES,STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION', time_zone = '+00:00'");

  const existing = (await source.query("select table_name from information_schema.tables where table_schema = 'public'")).rows.map((r) => r.table_name);
  const present = tables.filter((t) => existing.includes(t));
  const skipped = existing.filter((t) => !tables.includes(t));

  for (const t of present) {
    const [[{ n }]] = await target.query(`select count(*) n from "${t}"`);
    if (n) throw new Error(`"${t}" in MySQL already holds ${n} rows. Copy only into an empty database.`);
  }

  await target.query('start transaction');
  // A category may point at a parent that is inserted after it.
  await target.query('set foreign_key_checks = 0');
  const counts = [];
  for (const t of present) {
    const { rows, fields } = await source.query(`select * from "${t}"`);
    const names = fields.map((f) => `"${f.name}"`).join(', ');
    const values = rows.map((row) => fields.map((f) => {
      const v = row[f.name];
      return v !== null && typeof v === 'object' && !(v instanceof Date) ? JSON.stringify(v) : v;
    }));
    for (let i = 0; i < values.length; i += 200) await target.query(`insert into "${t}" (${names}) values ?`, [values.slice(i, i + 200)]);
    const [[{ n }]] = await target.query(`select count(*) n from "${t}"`);
    counts.push([t, rows.length, n]);
  }
  const wrong = counts.filter(([, from, to]) => from !== to);
  if (wrong.length) throw new Error(`Row counts differ: ${JSON.stringify(wrong)}`);

  // Every foreign key must still resolve, since checks were off while loading.
  const [keys] = await target.query(`select table_name t, column_name c, referenced_table_name r, referenced_column_name k
    from information_schema.key_column_usage where table_schema = database() and referenced_table_name is not null`);
  for (const { t, c, r, k } of keys) {
    const [[{ n }]] = await target.query(`select count(*) n from "${t}" a left join "${r}" b on a."${c}" = b."${k}" where a."${c}" is not null and b."${k}" is null`);
    if (n) throw new Error(`"${t}"."${c}" has ${n} rows pointing at nothing.`);
  }
  await target.query('commit');
  await target.query('set foreign_key_checks = 1');

  for (const [t, from, to] of counts) console.log(`${t.padEnd(16)} ${String(from).padStart(6)} -> ${String(to).padStart(6)}`);
  console.log(`Copied ${counts.reduce((a, [, n]) => a + n, 0)} rows in ${counts.length} tables.`);
  if (skipped.length) console.log(`Not copied (not part of the site): ${skipped.join(', ')}`);
} catch (e) {
  await target.query('rollback');
  throw e;
} finally {
  await source.end();
  await target.end();
}
