import { describe, expect, it } from 'vitest';
import { readIdToken } from '../lib/google';

const make = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`;
const good = { aud: 'me', iss: 'https://accounts.google.com', exp: 2_000_000_000, email: 'A@Example.com', email_verified: true, name: 'Asha' };

describe('Google ID token', () => {
  it('accepts a verified address meant for this app', () => {
    expect(readIdToken(make(good), 'me', 0)).toEqual({ email: 'a@example.com', name: 'Asha' });
  });
  it('refuses another app, another issuer, an old token, an unverified address and rubbish', () => {
    for (const bad of [{ aud: 'other' }, { iss: 'https://evil.test' }, { exp: 1 }, { email_verified: false }])
      expect(readIdToken(make({ ...good, ...bad }), 'me', 10_000)).toBeNull();
    expect(readIdToken('nonsense', 'me')).toBeNull();
  });
});
