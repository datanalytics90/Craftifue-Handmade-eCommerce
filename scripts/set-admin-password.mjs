// Resets the password of an existing admin. Run: DATABASE_URL=... node scripts/set-admin-password.mjs you@example.com
import { createInterface } from 'node:readline';
import bcrypt from 'bcryptjs';
import pg from 'pg';

const email = process.argv[2];
if (!email || !process.env.DATABASE_URL) throw new Error('Usage: DATABASE_URL=... node scripts/set-admin-password.mjs <email>');
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const password = await new Promise((resolve) => {
  rl.question('New password (10+ characters, typing is hidden): ', resolve);
  rl._writeToOutput = () => {};
});
rl.close();
if (password.length < 10) throw new Error('Use at least 10 characters.');
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const done = await db.query(`update "User" set "passwordHash" = $2 where lower(email) = lower($1) and role in ('ADMIN','STAFF')`, [email, await bcrypt.hash(password, 12)]);
await db.query(`delete from "Session" where "userId" in (select id from "User" where lower(email) = lower($1))`, [email]);
await db.end();
console.log(done.rowCount ? '\nPassword updated.' : '\nNo admin account with that email.');
