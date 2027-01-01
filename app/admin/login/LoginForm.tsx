'use client';
import { startTransition, useActionState } from 'react';
import { login } from '../actions';

export default function LoginForm() {
  const [error, action, busy] = useActionState(login, '');
  return (
    <form method="post" className="stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      <p role="alert" className="error">{error}</p>
      <button className="pill pill-ink" disabled={busy}>Sign in</button>
    </form>
  );
}
