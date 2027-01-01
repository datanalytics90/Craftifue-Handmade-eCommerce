'use client';
import { startTransition, useActionState } from 'react';
import { submitReview } from '../shop-actions';

export default function ReviewForm({ slug }: { slug: string }) {
  const [message, action, busy] = useActionState(submitReview.bind(null, slug), '');
  return (
    <details><summary>Write a review</summary>
      <form className="stack" method="post" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
        <label>Rating<select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Title<input name="title" maxLength={100} /></label>
        <label>Your review<textarea name="body" required rows={4} maxLength={1500} /></label>
        <button className="pill pill-ink small" disabled={busy}>Send review</button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
