'use client';
import { useState } from 'react';

/** Shrinks the photo to at most 1200px before sending, which also drops camera location data. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('encode'))), 'image/webp', 0.82));
}

export default function ImageField({ initial, label = 'Product photo' }: { initial: string; label?: string }) {
  const [url, setUrl] = useState(initial);
  const [note, setNote] = useState('');
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNote('Uploading…');
    try {
      const res = await fetch('/api/admin/upload', { method: 'POST', body: await shrink(file) });
      const data = await res.json();
      if (!res.ok) return setNote(data.error);
      setUrl(data.url);
      setNote('Uploaded. Save to use it.');
    } catch {
      setNote('Could not upload this file. Use a JPG, PNG or WebP image.');
    }
  }
  return (
    <fieldset>
      <legend>{label}</legend>
      {url && <img className="preview" src={url} alt="Current photo" />}
      <label>Upload a photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} /></label>
      <p role="status">{note}</p>
      <label>Or image address (https://… or /photos/…)<input name="image" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
    </fieldset>
  );
}
