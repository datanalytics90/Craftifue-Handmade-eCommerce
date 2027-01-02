import { randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authUrl, googleReady } from '@/lib/google';
import { getSettings } from '@/lib/settings';

export async function GET() {
  if (!googleReady() || (await getSettings()).googleSignInEnabled !== 'true') redirect('/sign-in');
  const state = randomBytes(24).toString('base64url'), verifier = randomBytes(48).toString('base64url');
  // "lax" so the cookie comes back with Google's redirect.
  (await cookies()).set('cf_oauth', `${state}.${verifier}`, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/api/auth', maxAge: 600 });
  redirect(authUrl(state, verifier));
}
