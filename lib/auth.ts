import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hasDb, query } from './db';

const COOKIE = 'cf_admin';
// Two weeks, so the shop owner is not asked again on every visit. Sign out ends it at once.
const HOURS = 14 * 24;
const CUSTOMER_COOKIE = 'cf_user';
const CUSTOMER_HOURS = 30 * 24;
// Compared against when no account matches, so timing does not reveal which emails exist.
const DUMMY = bcrypt.hashSync('no-such-account', 12);
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');

export type Admin = { id: string; name: string; role: string };

async function check(email: string, password: string, roles: string[]): Promise<string | null> {
  const [user] = await query<{ id: string; passwordHash: string }>(
    `select id, "passwordHash" from "User" where lower(email) = lower($1) and role::text = any($2) and not blocked`, [email.trim(), roles]);
  const match = await bcrypt.compare(password, user?.passwordHash || DUMMY);
  // An account without a password must never match the stand-in hash.
  return user?.passwordHash && match ? user.id : null;
}

async function startSession(userId: string, cookie: string, hours: number, sameSite: 'lax') {
  const token = randomBytes(32).toString('base64url');
  await query(`insert into "Session" (id, "userId", "expiresAt") values ($1, $2, (now() at time zone 'utc') + make_interval(hours => $3))`, [digest(token), userId, hours]);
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
  if (token) await query('delete from "Session" where id = $1', [digest(token)]);
  jar.delete(cookie);
}

export async function signIn(email: string, password: string): Promise<boolean> {
  const id = await check(email, password, ['ADMIN', 'STAFF']);
  if (id) await startSession(id, COOKIE, HOURS, 'lax');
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
  const [row] = await query<{ id: string }>(`insert into "User" (id, email, name, "passwordHash")
    select gen_random_uuid()::text, $1, $2, $3 where not exists (select 1 from "User" where lower(email) = $1)
    on conflict do nothing returning id`, [address, name.trim(), await bcrypt.hash(password, 12)]);
  if (row) await customerSession(row.id);
  return !!row;
}

/**
 * Signs in someone who has just proved they own the address (an emailed code), creating the account if needed.
 * Sign-up does not check email, so the first proof removes any password and session someone else may have set up.
 */
export async function signInVerified(email: string, name = ''): Promise<'ok' | 'new' | 'staff' | 'blocked'> {
  const address = email.trim().toLowerCase();
  const find = () => query<{ id: string; role: string; blocked: boolean; verified: boolean }>(
    `select id, role::text role, blocked, "emailVerifiedAt" is not null verified from "User" where lower(email) = $1`, [address]);
  let [user] = await find();
  let created = false;
  if (!user) {
    const rows = await query(`insert into "User" (id, email, name, "passwordHash", "emailVerifiedAt")
      values (gen_random_uuid()::text, $1, $2, '', (now() at time zone 'utc')) on conflict do nothing returning id`, [address, name.trim() || address.split('@')[0]]);
    created = rows.length > 0;
    [user] = await find();
  }
  if (user.role !== 'CUSTOMER') return 'staff';
  if (user.blocked) return 'blocked';
  if (!user.verified) {
    await query(`update "User" set "passwordHash" = '', mobile = null, "emailVerifiedAt" = (now() at time zone 'utc') where id = $1`, [user.id]);
    await query('delete from "Session" where "userId" = $1', [user.id]);
    await query('delete from "PasswordReset" where "userId" = $1', [user.id]);
  }
  await customerSession(user.id);
  return created ? 'new' : 'ok';
}

export async function signInByMobile(mobile: string): Promise<'ok' | 'none' | 'staff' | 'blocked'> {
  const [user] = await query<{ id: string; role: string; blocked: boolean }>('select id, role::text role, blocked from "User" where mobile = $1', [mobile]);
  if (!user) return 'none';
  if (user.role !== 'CUSTOMER') return 'staff';
  if (user.blocked) return 'blocked';
  await customerSession(user.id);
  return 'ok';
}

/** A new account for a proved mobile number. The email is not proved, so it is not marked as such. False if either is taken. */
export async function createByMobile(name: string, email: string, mobile: string): Promise<boolean> {
  const [row] = await query<{ id: string }>(`insert into "User" (id, email, name, "passwordHash", mobile)
    select gen_random_uuid()::text, $1, $2, '', $3 where not exists (select 1 from "User" where lower(email) = $1 or mobile = $3)
    on conflict do nothing returning id`, [email, name, mobile]);
  if (row) await customerSession(row.id);
  return !!row;
}

/** False when another account has the number. */
export async function linkMobile(userId: string, mobile: string): Promise<boolean> {
  return (await query('update "User" set mobile = $2 where id = $1 and not exists (select 1 from "User" where mobile = $2 and id <> $1) returning id', [userId, mobile])).length > 0;
}

export async function currentCustomer(): Promise<{ id: string; name: string; email: string } | null> {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (!token || !hasDb()) return null;
  const [user] = await query<{ id: string; name: string; email: string }>(`select u.id, u.name, u.email from "Session" s join "User" u on u.id = s."userId"
    where s.id = $1 and s."expiresAt" > (now() at time zone 'utc') and u.role = 'CUSTOMER' and not u.blocked`, [digest(token)]);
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
    where s.id = $1 and s."expiresAt" > (now() at time zone 'utc') and u.role in ('ADMIN','STAFF') and not u.blocked`, [digest(token)]);
  return admin ?? null;
}

/** Call in every admin page and action. */
export async function requireAdmin(): Promise<Admin> {
  return (await currentAdmin()) ?? redirect('/admin/login');
}

export const signOut = () => endSession(COOKIE);
