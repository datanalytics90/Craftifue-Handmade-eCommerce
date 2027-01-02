'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { currentCustomer, signInCustomer, signInVerified, signOutCustomer, signUp } from '@/lib/auth';
import { redeem } from '@/lib/loyalty';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';
import { sendCode, useCode } from '@/lib/otp';
import { getSettings } from '@/lib/settings';
import { emailReady, MIN_PASSWORD, resetPassword, sendReset } from '@/lib/reset';

export type Result = { error?: string; done?: string; next?: string; email?: string };

const text = (f: FormData, k: string) => String(f.get(k) ?? '');
const ip = async () => clientIp(await headers());
const DOWN = 'Accounts are not available right now.';
const WAIT = 'Too many tries. Wait 15 minutes.';
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()) && e.length <= 200;
// bcrypt reads only the first 72 bytes.
const passwordError = (p: string) => p.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : Buffer.byteLength(p) > 72 ? 'Use a shorter password.' : '';

export async function customerSignIn(_: Result, form: FormData): Promise<Result> {
  if (!hasDb()) return { error: DOWN };
  if (!(await allow(`signin:${await ip()}`, 8, 900))) return { error: WAIT };
  if (!(await signInCustomer(text(form, 'email'), text(form, 'password')))) return { error: 'Email or password is not correct.' };
  redirect('/account');
}

export async function customerSignUp(_: Result, form: FormData): Promise<Result> {
  if (!hasDb()) return { error: DOWN };
  const name = text(form, 'name').trim(), email = text(form, 'email'), password = text(form, 'password');
  if (!name || name.length > 100) return { error: 'Enter your name.' };
  if (!emailOk(email)) return { error: 'Enter a valid email.' };
  if (passwordError(password)) return { error: passwordError(password) };
  if (!(await allow(`signup:${await ip()}`, 5, 900))) return { error: WAIT };
  if (!(await signUp(name, email, password))) return { error: 'Could not create an account with that email. Try signing in or resetting your password.' };
  const ref = text(form, 'ref').trim();
  if (/^[0-9a-f]{10}$/.test(ref)) await query('update "User" set "referredBy" = (select id from "User" where "referralCode" = $2) where lower(email) = $1', [email.trim().toLowerCase(), ref]);
  after(() => notifyAdmin('New customer account', [['Name', name], ['Email', email.trim()]], email.trim()));
  redirect('/account');
}

/** First call sends the code; the second, with the code, signs in. */
export async function codeSignIn(_: Result, form: FormData): Promise<Result> {
  if (!hasDb()) return { error: DOWN };
  if ((await getSettings()).emailOtpEnabled !== 'true') return { error: 'Sign-in codes are switched off.' };
  const email = text(form, 'email').trim().toLowerCase(), code = text(form, 'code').trim();
  if (!emailOk(email)) return { error: 'Enter a valid email.' };
  if (!code) {
    if (!(await allow(`code-ip:${await ip()}`, 10, 900)) || !(await allow(`code-to:${email}`, 3, 900))) return { error: WAIT };
    if (!(await sendCode(email))) return { error: 'The code could not be sent. Try again, or sign in with your password.' };
    return { email, done: `We sent a code to ${email}. It works for 10 minutes.` };
  }
  if (!(await allow(`code-try:${await ip()}`, 20, 900))) return { email, error: WAIT };
  if (!(await useCode(email, code))) return { email, error: 'That code is not correct or has expired.' };
  const result = await signInVerified(email);
  if (result === 'staff' || result === 'blocked') return { email, error: result === 'staff' ? 'Staff accounts sign in with their password on the admin page.' : 'This account cannot sign in. Please contact us.' };
  if (result === 'new') after(() => notifyAdmin('New customer account', [['Email', email]], email));
  redirect('/account');
}

export async function customerSignOut() {
  await signOutCustomer();
  redirect('/sign-in');
}

export async function forgotPassword(area: 'admin' | 'customer', _: Result, form: FormData): Promise<Result> {
  if (!hasDb()) return { error: DOWN };
  if (!emailReady()) return { error: area === 'admin' ? 'Email is not set up yet. Reset with scripts/set-admin-password.mjs.' : 'Password reset by email is not set up yet. Please contact us.' };
  const email = text(form, 'email').trim().toLowerCase();
  if (!emailOk(email)) return { error: 'Enter a valid email.' };
  if (!(await allow(`forgot:${await ip()}`, 5, 900))) return { error: WAIT };
  // Sent after the reply, so the response time does not reveal whether the account exists.
  if (await allow(`forgot-to:${email}`, 3, 900)) after(() => sendReset(email, area === 'admin' ? ['ADMIN', 'STAFF'] : ['CUSTOMER']));
  return { done: 'If an account uses that email, a reset link is on its way.' };
}

export async function chooseNewPassword(_: Result, form: FormData): Promise<Result> {
  if (!hasDb()) return { error: DOWN };
  const password = text(form, 'password');
  if (passwordError(password)) return { error: passwordError(password) };
  if (password !== text(form, 'confirm')) return { error: 'The two passwords do not match.' };
  if (!(await allow(`reset:${await ip()}`, 8, 900))) return { error: WAIT };
  const area = await resetPassword(text(form, 'token'), password);
  if (!area) return { error: 'This link has expired or was already used. Ask for a new one.' };
  return { done: 'Password changed.', next: area === 'admin' ? '/admin/login' : '/sign-in' };
}

export async function redeemPoints(_: Result, form: FormData): Promise<Result> {
  const user = await currentCustomer();
  if (!user) return { error: 'Sign in again.' };
  if (!(await allow(`redeem:${user.id}`, 10, 900))) return { error: WAIT };
  const { code, error } = await redeem(user, Number(form.get('points')));
  revalidatePath('/account');
  return code ? { done: `Your code is ${code}. Use it at checkout within 90 days.` } : { error };
}

export async function saveBirthday(_: Result, form: FormData): Promise<Result> {
  const user = await currentCustomer();
  const day = text(form, 'birthday');
  if (!user || !/^(19|20)\d\d-\d\d-\d\d$/.test(day) || Number.isNaN(Date.parse(day))) return { error: 'Choose a date.' };
  // Set once, so the birthday points cannot be collected twice by moving the date.
  const set = await query('update "User" set birthday = $2 where id = $1 and birthday is null returning id', [user.id, day]);
  revalidatePath('/account');
  return set.length ? { done: 'Saved.' } : { error: 'Your birthday is already saved. Contact us to change it.' };
}
