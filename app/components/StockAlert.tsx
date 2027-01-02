'use client';
import { EMAIL } from '@/lib/fields';
import { useState } from 'react';

export default function StockAlert({ slug }: { slug: string }) {
  const [message, setMessage] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const ok = await fetch('/api/stock-alert', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, email: data.get('email') }) }).then((r) => r.ok).catch(() => false);
    setMessage(ok ? 'We will email you once when it is back.' : 'Not saved. Check the email and try again.');
  }
  return (
    <form className="pincheck" onSubmit={submit}>
      <label className="field">Email me when it is back
        <span><input type="email" name="email" {...EMAIL} autoComplete="email" /><button className="pill pill-ink small">Notify me</button></span>
      </label>
      <p role="status">{message}</p>
    </form>
  );
}
