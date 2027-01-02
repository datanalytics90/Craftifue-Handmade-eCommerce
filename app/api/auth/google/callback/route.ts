import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { signInVerified } from '@/lib/auth';
import { exchange, googleReady } from '@/lib/google';
import { notifyAdmin } from '@/lib/notify';
import { getSettings } from '@/lib/settings';

export async function GET(request: Request) {
  if (!googleReady() || (await getSettings()).googleSignInEnabled !== 'true') redirect('/sign-in');
  const jar = await cookies();
  const [state, verifier] = (jar.get('cf_oauth')?.value ?? '').split('.');
  jar.delete({ name: 'cf_oauth', path: '/api/auth' });
  const q = new URL(request.url).searchParams;
  // The state must match the one this browser was given, or someone else started the sign-in.
  if (!state || !verifier || q.get('state') !== state || !q.get('code')) redirect('/sign-in?error=google');
  const who = await exchange(q.get('code')!, verifier).catch(() => null);
  if (!who) redirect('/sign-in?error=google');
  const result = await signInVerified(who.email, who.name);
  if (result === 'staff' || result === 'blocked') redirect(`/sign-in?error=${result}`);
  if (result === 'new') after(() => notifyAdmin('New customer account', [['Name', who.name], ['Email', who.email]], who.email));
  redirect('/account');
}
