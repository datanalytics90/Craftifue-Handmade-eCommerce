import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { exec, hasDb, isDuplicate, query } from './db';

const COOKIE = 'cf_admin';
const HOURS = 8;
const CUSTOMER_COOKIE = 'cf_user';
const CUSTOMER_HOURS = 30 * 24;
// Compared against when no account matches, so timing does not reveal which emails exist.
const DUMMY = bcrypt.hashSync('no-such-account', 12);
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export type Admin = { id: string; name: string; role: string };

async function check(email: string, password: string, roles: string[]): Promise<string | null> {
  const [user] = await query<{ id: string; passwordHash: string }>(
    `select id, "passwordHash" from "User" where lower(email) = lower($1) and role in ($2) and not blocked`, [email.trim(), roles]);
  const match = await bcrypt.compare(password, user?.passwordHash || DUMMY);
  return user && match ? user.id : null;
}

async function startSession(userId: string, cookie: string, hours: number, sameSite: 'strict' | 'lax') {
  const token = randomBytes(32).toString('base64url');
  await exec(`insert into "Session" (id, "userId", "expiresAt") values ($1, $2, date_add(utc_timestamp(3), interval $3 hour))`, [digest(token), userId, hours]);
  (await cookies()).set(cookie, token, { httpOnly: true, sameSite, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: hours * 3600 });
}

const MARKER = 'cf_in';
async function customerSession(userId: string) {
  await startSession(userId, CUSTOMER_COOKIE, CUSTOMER_HOURS, 'lax');
  (await cookies()).set(MARKER, '1', { sameSite: 'lax', path: '/', maxAge: CUSTOMER_HOURS * 3600 });
}

async function endSession(cookie: string) {
  const jar = await cookies();
  const token = jar.get(cookie)?.value;
  if (token) await exec('delete from "Session" where id = $1', [digest(token)]);
  jar.delete(cookie);
}

export async function signIn(email: string, password: string): Promise<boolean> {
  const id = await check(email, password, ['ADMIN', 'STAFF']);
  if (id) await startSession(id, COOKIE, HOURS, 'strict');
  return !!id;
}

export async function signInCustomer(email: string, password: string): Promise<boolean> {
  const id = await check(email, password, ['CUSTOMER']);
  if (id) await customerSession(id);
  return !!id;
}

/** False when the email is already registered. */
export async function signUp(name: string, email: string, password: string): Promise<boolean> {
  const address = email.trim().toLowerCase();
  const id = randomUUID(), hash = await bcrypt.hash(password, 12);
  let made = 0;
  try {
    made = await exec(`insert into "User" (id, email, name, "passwordHash")
      select $4, $1, $2, $3 from dual where not exists (select 1 from "User" where lower(email) = $1)`, [address, name.trim(), hash, id]);
  } catch (e) {
    if (!isDuplicate(e)) throw e;
  }
  if (made) await customerSession(id);
  return !!made;
}

export async function currentCustomer(): Promise<{ id: string; name: string; email: string } | null> {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (!token || !hasDb()) return null;
  const [user] = await query<{ id: string; name: string; email: string }>(`select u.id, u.name, u.email from "Session" s join "User" u on u.id = s."userId"
    where s.id = $1 and s."expiresAt" > utc_timestamp(3) and u.role = 'CUSTOMER' and not u.blocked`, [digest(token)]);
  return user ?? null;
}

export async function signOutCustomer() {
  await endSession(CUSTOMER_COOKIE);
  (await cookies()).delete(MARKER);
}

export async function currentAdmin(): Promise<Admin | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !hasDb()) return null;
  const [admin] = await query<Admin>(`select u.id, u.name, u.role from "Session" s join "User" u on u.id = s."userId"
    where s.id = $1 and s."expiresAt" > utc_timestamp(3) and u.role in ('ADMIN','STAFF') and not u.blocked`, [digest(token)]);
  return admin ?? null;
}

/** Call in every admin page and action. */
export async function requireAdmin(): Promise<Admin> {
  return (await currentAdmin()) ?? redirect('/admin/login');
}

export const signOut = () => endSession(COOKIE);
