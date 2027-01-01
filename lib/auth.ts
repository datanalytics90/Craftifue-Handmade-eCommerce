import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hasDb, query } from './db';

const COOKIE = 'cf_admin';
const HOURS = 8;
// Compared against when no account matches, so timing does not reveal which emails exist.
const DUMMY = bcrypt.hashSync('no-such-account', 12);
const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export type Admin = { id: string; name: string; role: string };

export async function signIn(email: string, password: string): Promise<boolean> {
  const [user] = await query<{ id: string; passwordHash: string }>(
    `select id, "passwordHash" from "User" where lower(email) = lower($1) and role in ('ADMIN','STAFF') and not blocked`, [email.trim()]);
  const match = await bcrypt.compare(password, user?.passwordHash || DUMMY);
  if (!user || !match) return false;
  const token = randomBytes(32).toString('base64url');
  await query(`insert into "Session" (id, "userId", "expiresAt") values ($1, $2, (now() at time zone 'utc') + make_interval(hours => $3))`, [digest(token), user.id, HOURS]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: HOURS * 3600 });
  return true;
}

export async function currentAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !hasDb()) return null;
  const [admin] = await query<Admin>(`select u.id, u.name, u.role from "Session" s join "User" u on u.id = s."userId"
    where s.id = $1 and s."expiresAt" > (now() at time zone 'utc') and u.role in ('ADMIN','STAFF') and not u.blocked`, [digest(token)]);
  return admin ?? null;
}

/** Call in every admin page and action. */
export async function requireAdmin(): Promise<Admin> {
  return (await currentAdmin()) ?? redirect('/admin/login');
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query('delete from "Session" where id = $1', [digest(token)]);
  jar.delete(COOKIE);
}
