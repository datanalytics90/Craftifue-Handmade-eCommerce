'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { signInCustomer, signOutCustomer, signUp } from '@/lib/auth';
import { hasDb } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';
import { emailReady, MIN_PASSWORD, resetPassword, sendReset } from '@/lib/reset';

export type Result = { error?: string; done?: string; next?: string };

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
  after(() => notifyAdmin('New customer account', [['Name', name], ['Email', email.trim()]], email.trim()));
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
