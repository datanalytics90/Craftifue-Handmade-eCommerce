'use server';
import { randomBytes } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { createByMobile, currentCustomer, digest, linkMobile, signInByMobile } from '@/lib/auth';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';
import { getSettings } from '@/lib/settings';
import { checkSms, indianMobile, sendSms, smsReady } from '@/lib/twilio';

export type Phone = { step?: 'code' | 'details'; mobile?: string; error?: string; done?: string };

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const WAIT = 'Too many tries. Wait 15 minutes.';
const COOKIE = 'cf_mobile';

/** Sends or checks the SMS code. Returns nothing once the number is proved. */
async function prove(mobile: string, code: string): Promise<Phone | null> {
  const s = await getSettings();
  if (!hasDb() || !smsReady() || s.smsOtpEnabled !== 'true') return { error: 'SMS codes are not available right now.' };
  if (!mobile) return { error: 'Enter a 10-digit Indian mobile number.' };
  const ip = clientIp(await headers());
  if (!code) {
    // Every message costs money, so the whole site also has a daily ceiling.
    if (!(await allow(`sms-ip:${ip}`, 5, 900)) || !(await allow(`sms-to:${mobile}`, 3, 900))) return { error: WAIT };
    if (!(await allow('sms-day', 200, 86_400))) return { error: 'SMS codes are paused for today. Please use another way to sign in.' };
    if (!(await sendSms(mobile, s.twilioVerifySid))) return { error: 'The SMS could not be sent. Please use another way to sign in.' };
    return { step: 'code', mobile, done: `We sent a code by SMS to ${mobile}.` };
  }
  if (!(await allow(`sms-try-ip:${ip}`, 20, 900)) || !(await allow(`sms-try:${mobile}`, 6, 600))) return { step: 'code', mobile, error: WAIT };
  if (!(await checkSms(mobile, code, s.twilioVerifySid))) return { step: 'code', mobile, error: 'That code is not correct or has expired.' };
  return null;
}

const refused = (r: string) => r === 'staff' ? 'Staff accounts sign in with their password on the admin page.' : 'This account cannot sign in. Please contact us.';

/** Mobile, then code. A number with no account then gives a name and email. */
export async function phoneSignIn(_: Phone, form: FormData): Promise<Phone> {
  const mobile = indianMobile(text(form, 'mobile'));
  if (form.has('name')) return finish(mobile, text(form, 'name'), text(form, 'email').toLowerCase());
  const pending = await prove(mobile, text(form, 'code'));
  if (pending) return pending;
  const result = await signInByMobile(mobile);
  if (result === 'staff' || result === 'blocked') return { error: refused(result) };
  if (result === 'ok') redirect('/account');
  // Remember, for ten minutes and for this browser only, that this number was proved.
  const token = randomBytes(32).toString('base64url');
  await query(`insert into "LoginCode" (email, code, "expiresAt") values ($1, $2, (now() at time zone 'utc') + interval '10 minutes')
    on conflict (email) do update set code = excluded.code, "expiresAt" = excluded."expiresAt"`, [`mobile:${mobile}`, digest(token)]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 600 });
  return { step: 'details', mobile, done: 'Number confirmed. Add your name and email to finish.' };
}

async function finish(mobile: string, name: string, email: string): Promise<Phone> {
  const again = (error: string): Phone => ({ step: 'details', mobile, error });
  if (!name || name.length > 100) return again('Enter your name.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return again('Enter a valid email.');
  const token = (await cookies()).get(COOKIE)?.value ?? '';
  const proof = [`mobile:${mobile}`, digest(token)];
  const [ok] = await query(`select 1 from "LoginCode" where email = $1 and code = $2 and "expiresAt" > (now() at time zone 'utc')`, proof);
  if (!mobile || !ok) return { error: 'That took too long. Send a new code.' };
  if (!(await createByMobile(name, email, mobile))) return again('That email already has an account. Sign in with it, then add your mobile number under Your account.');
  await query('delete from "LoginCode" where email = $1', [proof[0]]);
  (await cookies()).delete(COOKIE);
  after(() => notifyAdmin('New customer account', [['Name', name], ['Email', email], ['Mobile', mobile]], email));
  redirect('/account');
}

/** A signed-in shopper adds or changes their mobile number. */
export async function addMobile(_: Phone, form: FormData): Promise<Phone> {
  const user = await currentCustomer();
  if (!user) return { error: 'Sign in again.' };
  const mobile = indianMobile(text(form, 'mobile'));
  const pending = await prove(mobile, text(form, 'code'));
  if (pending) return pending;
  if (!(await linkMobile(user.id, mobile))) return { error: 'That number is already used on another account.' };
  revalidatePath('/account');
  return { done: `${mobile} is saved. You can now sign in with it.` };
}
