// One-time sign-in codes sent by email.
import { randomInt } from 'node:crypto';
import { digest } from './auth';
import { query } from './db';
import { sendMail } from './mail';

const MINUTES = 10;
const TRIES = 5;
const hash = (email: string, code: string) => digest(`${email}:${code}`);

/** A new code replaces any earlier one. False when the email could not be sent. */
export async function sendCode(email: string): Promise<boolean> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await query(`insert into "LoginCode" (email, code, "expiresAt") values ($1, $2, (now() at time zone 'utc') + make_interval(mins => $3))
    on conflict (email) do update set code = excluded.code, "expiresAt" = excluded."expiresAt", attempts = 0`, [email, hash(email, code), MINUTES]);
  return sendMail(email, `${code} is your Craftifue sign-in code`, `Your sign-in code is ${code}. It works once, for ${MINUTES} minutes.\n\nIf you did not ask for it, ignore this email. Nobody from Craftifue will ask you for this code.`);
}

/** True once per code. The attempt is counted before the code is compared, so guesses cannot run in parallel. */
export async function useCode(email: string, code: string): Promise<boolean> {
  const [row] = await query<{ code: string }>(`update "LoginCode" set attempts = attempts + 1
    where email = $1 and attempts < $2 and "expiresAt" > (now() at time zone 'utc') returning code`, [email, TRIES]);
  if (!row || row.code !== hash(email, code)) return false;
  return (await query('delete from "LoginCode" where email = $1 and code = $2 returning email', [email, row.code])).length > 0;
}
