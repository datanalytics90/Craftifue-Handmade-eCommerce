'use client';
import { startTransition, useActionState, useState } from 'react';
import { submitReview } from '../shop-actions';

/** Photos are shrunk in the browser, which also removes camera location data. Videos are sent as they are. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === 'video/mp4') return file;
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/webp', 0.82));
}

export default function ReviewForm({ slug }: { slug: string }) {
  const [message, action, busy] = useActionState(submitReview.bind(null, slug), '');
  const [media, setMedia] = useState<string[]>([]);
  const [note, setNote] = useState('');
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNote('Uploading…');
    try {
      const res = await fetch('/api/review-upload', { method: 'POST', body: await prepare(file) });
      const data = await res.json();
      if (!res.ok) return setNote(data.error);
      setMedia((m) => [...m, data.url].slice(0, 3));
      setNote('Added.');
    } catch {
      setNote('Could not add this file. Use a photo or an MP4 video.');
    }
  }
  return (
    <details><summary>Write a review</summary>
      <form className="stack" method="post" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
        <label>Rating<select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Title<input name="title" maxLength={100} /></label>
        <label>Your review<textarea name="body" required minLength={10} rows={4} maxLength={1500} /></label>
        {media.length < 3 && <label>Photo or short video (optional)<input type="file" accept="image/*,video/mp4" onChange={pick} /></label>}
        <p role="status">{note}{media.length > 0 && ` ${media.length} attached.`}</p>
        <input type="hidden" name="media" value={JSON.stringify(media)} />
        <button className="pill pill-ink small" disabled={busy}>Send review</button>
        <p role="status">{message}</p>
      </form>
    </details>
  );
}
