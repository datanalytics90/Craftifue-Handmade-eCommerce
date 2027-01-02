'use client';
import { useState, useTransition } from 'react';
import { importFile } from '../../actions';
import type { Preview } from '@/lib/import';

export default function ImportBox() {
  const [kind, setKind] = useState('stock');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, start] = useTransition();

  const send = (apply: boolean) => start(async () => {
    const form = new FormData();
    form.set('kind', kind);
    form.set('file', file!);
    form.set('apply', String(apply));
    setPreview(await importFile(form).catch(() => ({ summary: 'The file could not be sent. Try again.', changes: [], errors: [], applied: false })));
  });

  return (
    <div className="import">
      <div className="bar">
        <label>What is in the file<select value={kind} onChange={(e) => { setKind(e.target.value); setPreview(null); }}>
          <option value="stock">Products and stock</option><option value="pincodes">Delivery pincodes</option></select></label>
        <label>File (.csv, .xlsx or .json, up to 700 KB)<input type="file" accept=".csv,.tsv,.xlsx,.json" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }} /></label>
        <button type="button" className="pill pill-ink small" disabled={!file || busy} onClick={() => send(false)}>{busy ? 'Working…' : 'Check file'}</button>
      </div>
      {preview && (
        <div role="status">
          <p><b>{preview.summary}</b></p>
          {preview.errors.length > 0 && <><ul className="error">{preview.errors.map((e) => <li key={e}>{e}</li>)}</ul><p>Nothing was saved. Fix these rows and check the file again.</p></>}
          {preview.changes.length > 0 && <ul className="changes">{preview.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>}
          {!preview.applied && !preview.errors.length && preview.changes.length > 0 && <button type="button" className="pill pill-ink small" disabled={busy} onClick={() => send(true)}>Apply these changes</button>}
        </div>
      )}
    </div>
  );
}
