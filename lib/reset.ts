import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { digest } from './auth';
import { exec, query, tx } from './db';
import { emailReady, sendMail, siteUrl } from './mail';

export const MIN_PASSWORD = 10;
const MINUTES = 30;

export { emailReady, siteUrl };

/** Emails a one-time link if the account exists. Says nothing either way to the caller. */
export async function sendReset(email: string, roles: string[]): Promise<void> {
  const [user] = await query<{ id: string; email: string }>(
    `select id, email from "User" where lower(email) = lower($1) and role in ($2) and not blocked`, [email.trim(), roles]);
  if (!user) return;
  const token = randomBytes(32).toString('base64url');
  await exec(`delete from "PasswordReset" where "userId" = $1`, [user.id]);
  await exec(`insert into "PasswordReset" (id, "userId", "expiresAt") values ($1, $2, date_add(utc_timestamp(3), interval $3 minute))`, [digest(token), user.id, MINUTES]);
  // The token sits after "#", which browsers never send to a server, so it stays out of logs.
  const link = `${siteUrl()}/reset-password#${token}`;
  await sendMail(user.email, 'Reset your Craftifue password',
    `Open this link to choose a new password. It works once, for ${MINUTES} minutes.\n\n${link}\n\nIf you did not ask for this, ignore this email.`);
}

/** Uses the link once, sets the password and signs the account out everywhere. */
export async function resetPassword(token: string, password: string): Promise<'admin' | 'customer' | null> {
  const id = digest(token), hash = await bcrypt.hash(password, 12);
  const user = await tx(async (c) => {
    const [used] = await c.query<{ userId: string }>('select "userId" from "PasswordReset" where id = $1 and "usedAt" is null and "expiresAt" > utc_timestamp(3) for update', [id]);
    if (!used) return null;
    await c.exec('update "PasswordReset" set "usedAt" = utc_timestamp(3) where id = $1', [id]);
    const [changed] = await c.query<{ role: string }>('select role from "User" where id = $1 and not blocked for update', [used.userId]);
    if (!changed) return null;
    await c.exec('update "User" set "passwordHash" = $2 where id = $1', [used.userId, hash]);
    await c.exec('delete from "Session" where "userId" = $1', [used.userId]);
    return changed;
  });
  if (!user) return null;
  return user.role === 'CUSTOMER' ? 'customer' : 'admin';
}
