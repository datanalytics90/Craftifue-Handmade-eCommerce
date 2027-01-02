'use client';
import { EMAIL, NAME } from '@/lib/fields';
import Link from 'next/link';
import { startTransition, useActionState, useEffect, useState } from 'react';
import type { Result } from '../account-actions';

const FIELDS = {
  name: { label: 'Name', type: 'text', autoComplete: 'name' },
  email: { label: 'Email', type: 'email', autoComplete: 'email' },
  password: { label: 'Password', type: 'password', autoComplete: 'current-password' },
  newPassword: { label: 'New password (10+ characters)', type: 'password', autoComplete: 'new-password' },
  confirm: { label: 'Repeat the password', type: 'password', autoComplete: 'new-password' },
};

export default function AccountForm({ action, fields, submit }: {
  action: (state: Result, form: FormData) => Promise<Result>; fields: (keyof typeof FIELDS)[]; submit: string;
}) {
  const [state, run, busy] = useActionState(action, {});
  return (
    // Submitted by hand so the typed values stay after an error.
    <form method="post" className="stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      {fields.map((key) => <Field key={key} name={key === 'newPassword' ? 'password' : key} {...FIELDS[key]} />)}
      {fields.includes('confirm') && <TokenField />}
      <RefField />
      <p role="alert" className="error">{state.error}</p>
      <p role="status">{state.done}{state.next && <> <Link href={state.next}>Sign in</Link></>}</p>
      {!state.next && <button className="pill pill-ink" disabled={busy}>{submit}</button>}
    </form>
  );
}

/** Carries a friend's referral code from the sign-up link. Ignored by other forms. */
function RefField() {
  const [ref, setRef] = useState('');
  useEffect(() => setRef(new URLSearchParams(window.location.search).get('ref') ?? ''), []);
  return ref ? <input type="hidden" name="ref" value={ref} /> : null;
}

/** Takes the reset token from the address bar, then removes it from history. */
function TokenField() {
  const [token, setToken] = useState('');
  useEffect(() => {
    const found = window.location.hash.slice(1);
    if (!found) return;
    setToken(found);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  return <input type="hidden" name="token" value={token} />;
}

/** Label floats above the typed value; password fields can be shown. */
function Field({ label, type, ...input }: { label: string; type: string; name: string; autoComplete: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="float">
      <label>
        <input {...input} {...(type === 'email' ? EMAIL : input.name === 'name' ? NAME : { maxLength: 200 })}
          // A new password needs ten characters; signing in accepts whatever was set before.
          minLength={input.autoComplete === 'new-password' ? 10 : input.name === 'name' ? 2 : undefined} type={shown ? 'text' : type} placeholder=" " required />
        <span>{label}</span>
      </label>
      {type === 'password' && <button type="button" className="reveal-pass" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>}
    </div>
  );
}
