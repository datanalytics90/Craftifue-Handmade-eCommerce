'use client';
import { EMAIL } from '@/lib/fields';
import { useActionState } from 'react';
import { codeSignIn } from '../account-actions';

export default function CodeSignIn() {
  const [state, action, busy] = useActionState(codeSignIn, {});
  const email = state.email;
  return (
    <details className="code-signin" open={!!(email || state.error) || undefined}>
      <summary>Email me a sign-in code</summary>
      <form action={action} className="form">
        <label className="field wide">Email<input name="email" type="email" {...EMAIL} autoComplete="email" defaultValue={email} readOnly={!!email} /></label>
        {email && <label className="field wide">6-digit code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus /></label>}
        {state.done && <p className="wide" role="status">{state.done}</p>}
        {state.error && <p className="wide error" role="alert">{state.error}</p>}
        <button className="pill pill-ink" disabled={busy}>{email ? 'Sign in' : 'Send code'}</button>
        {email && <a className="link" href="/sign-in">Use another email</a>}
      </form>
    </details>
  );
}
