'use client';
import { useState } from 'react';
import type { Line } from '@/lib/cart';

export default function SaveCart({ lines }: { lines: Line[] }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    const res = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: data.get('email'), consent: data.get('consent') === 'on', lines }) })
      .then((r) => r.json()).catch(() => ({ ok: false, error: 'Could not reach the server. Try again.' }));
    setMessage(res.ok ? 'Saved. We may email you about this cart.' : res.error);
    setBusy(false);
  }
  return (
    <form className="save-cart" onSubmit={onSubmit} noValidate>
      <label htmlFor="save-email">Save your cart</label>
      <input id="save-email" name="email" type="email" autoComplete="email" placeholder="name@example.com" />
      <label className="check"><input name="consent" type="checkbox" /> You may email me about this cart.</label>
      <button className="pill pill-cream small" disabled={busy}>Save cart</button>
      <p role="status">{message}</p>
    </form>
  );
}
