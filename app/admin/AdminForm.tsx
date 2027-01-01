'use client';
import { startTransition, useActionState } from 'react';

/** Keeps what was typed when the server reports a problem. */
export default function AdminForm({ action, submit, children }: { action: (state: string, form: FormData) => Promise<string>; submit: string; children: React.ReactNode }) {
  const [message, run, busy] = useActionState(action, '');
  return (
    <form method="post" className="stack wide" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)); }}>
      {children}
      <p role="alert" className="error">{message}</p>
      <button className="pill pill-ink" disabled={busy}>{submit}</button>
    </form>
  );
}
