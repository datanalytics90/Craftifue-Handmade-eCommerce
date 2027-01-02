'use client';
import { EMAIL, MOBILE, NAME } from '@/lib/fields';
import { useState } from 'react';

export default function BookingForm({ workshop, left }: { workshop: string; left: number }) {
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  if (!left) return <p className="notice">Full.</p>;
  if (sent) return <p className="notice" role="status">Request received. We will contact you to confirm your seat.</p>;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => { data[k] = String(v); });
    const res = await fetch('/api/workshop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...data, workshop }) }).catch(() => null);
    if (res?.ok) setSent(true);
    else setMessage((await res?.json().catch(() => null))?.error ?? 'Not sent. Try again.');
  }
  return (
    <details><summary>Request a seat</summary>
      <form className="form" onSubmit={submit}>
        <label className="field">Name<input name="name" {...NAME} autoComplete="name" /></label>
        <label className="field">Email<input name="email" type="email" {...EMAIL} autoComplete="email" /></label>
        <label className="field">Mobile number<input name="phone" type="tel" {...MOBILE} autoComplete="tel-national" /></label>
        <label className="field">Seats<input name="seats" type="number" min={1} max={Math.min(left, 10)} defaultValue={1} required /></label>
        <label className="check wide"><input type="checkbox" required /> You may contact me about this booking.</label>
        <p role="alert" className="error">{message}</p>
        <button className="pill pill-ink">Send request</button>
      </form>
    </details>
  );
}
