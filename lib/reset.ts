import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { digest } from './auth';
import { query } from './db';

export const MIN_PASSWORD = 10;
const MINUTES = 30;

export const emailReady = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/** Built from settings, never from the request, so a forged Host header cannot redirect the link. */
export function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  if (process.env.VERCEL_ENV === 'production') return 'https://www.craftifue.store';
  const preview = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return preview ? `https://${preview}` : 'http://localhost:3000';
}

/** Emails a one-time link if the account exists. Says nothing either way to the caller. */
export async function sendReset(email: string, roles: string[]): Promise<void> {
  const [user] = await query<{ id: string; email: string }>(
    `select id, email from "User" where lower(email) = lower($1) and role::text = any($2) and not blocked`, [email.trim(), roles]);
  if (!user) return;
  const token = randomBytes(32).toString('base64url');
  await query(`delete from "PasswordReset" where "userId" = $1`, [user.id]);
  await query(`insert into "PasswordReset" (id, "userId", "expiresAt") values ($1, $2, (now() at time zone 'utc') + make_interval(mins => $3))`, [digest(token), user.id, MINUTES]);
  // The token sits after "#", which browsers never send to a server, so it stays out of logs.
  const link = `${siteUrl()}/reset-password#${token}`;
  const res = await fetch(process.env.EMAIL_API_URL || 'https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [user.email],
      subject: 'Reset your Craftifue password',
      text: `Open this link to choose a new password. It works once, for ${MINUTES} minutes.\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
    }),
  });
  if (!res.ok) console.error('Reset email failed', res.status);
}

/** Uses the link once, sets the password and signs the account out everywhere. */
export async function resetPassword(token: string, password: string): Promise<'admin' | 'customer' | null> {
  const [user] = await query<{ role: string }>(`
    with used as (update "PasswordReset" set "usedAt" = (now() at time zone 'utc')
      where id = $1 and "usedAt" is null and "expiresAt" > (now() at time zone 'utc') returning "userId"),
    changed as (update "User" set "passwordHash" = $2 where id in (select "userId" from used) and not blocked returning id, role),
    ended as (delete from "Session" where "userId" in (select id from changed))
    select role::text from changed`, [digest(token), await bcrypt.hash(password, 12)]);
  if (!user) return null;
  return user.role === 'CUSTOMER' ? 'customer' : 'admin';
}
