// Resets the password of an existing admin. Run: MYSQL_URL=mysql://... node scripts/set-admin-password.mjs you@example.com
import { createInterface } from 'node:readline';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';
import { connectionOptions } from '../lib/mysql-options.mjs';

const email = process.argv[2];
if (!email || !process.env.MYSQL_URL) throw new Error('Usage: MYSQL_URL=mysql://... node scripts/set-admin-password.mjs <email>');
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const password = await new Promise((resolve) => {
  rl.question('New password (10+ characters, typing is hidden): ', resolve);
  rl._writeToOutput = () => {};
});
rl.close();
if (password.length < 10) throw new Error('Use at least 10 characters.');
const db = await mysql.createConnection({ ...connectionOptions(process.env.MYSQL_URL), timezone: 'Z' });
const [done] = await db.query(`update User set passwordHash = ? where lower(email) = lower(?) and role in ('ADMIN','STAFF')`, [await bcrypt.hash(password, 12), email]);
await db.query(`delete from Session where userId in (select id from User where lower(email) = lower(?))`, [email]);
await db.end();
console.log(done.affectedRows ? '\nPassword updated.' : '\nNo admin account with that email.');
