// "Sign in with Google" (OAuth 2.0 authorisation code flow with PKCE).
import { createHash } from 'node:crypto';
import { siteUrl } from './mail';

export const googleReady = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const redirectUri = () => `${siteUrl()}/api/auth/google/callback`;

export const authUrl = (state: string, verifier: string) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
  client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: redirectUri(), response_type: 'code', scope: 'openid email profile', state, prompt: 'select_account',
  code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
})}`;

/** Who the ID token is for, or null. The token must have come straight from Google over TLS; its signature is not checked here. */
export function readIdToken(token: string, clientId: string, now = Date.now()): { email: string; name: string } | null {
  try {
    const c = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString());
    const ok = c.aud === clientId && (c.iss === 'https://accounts.google.com' || c.iss === 'accounts.google.com')
      && c.exp * 1000 > now && c.email_verified === true && typeof c.email === 'string';
    return ok ? { email: c.email.toLowerCase(), name: String(c.name ?? '').slice(0, 100) } : null;
  } catch {
    return null;
  }
}

export async function exchange(code: string, verifier: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: redirectUri(), grant_type: 'authorization_code', code_verifier: verifier }),
  });
  if (!res.ok) { console.error('Google sign-in failed', res.status); return null; }
  return readIdToken(String((await res.json()).id_token ?? ''), process.env.GOOGLE_CLIENT_ID!);
}
