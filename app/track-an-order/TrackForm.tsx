'use client';
import { startTransition, useActionState } from 'react';
import { trackOrder } from '../shop-actions';

export default function TrackForm() {
  const [error, action, busy] = useActionState(trackOrder, '');
  return (
    <form method="post" className="stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <label>Order number<input name="number" required placeholder="CF2701-123456" /></label>
      <label>Email used for the order<input name="email" type="email" required /></label>
      <p role="alert" className="error">{error}</p>
      <button className="pill pill-ink" disabled={busy}>Track order</button>
    </form>
  );
}
