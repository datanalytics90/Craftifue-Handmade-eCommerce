'use client';
import { useRef, useState } from 'react';
import type { Errors } from '@/lib/validate';

export type Field = { name: string; label: string; type?: string; area?: boolean; auto?: string; optional?: boolean; accept?: string; wide?: boolean };

/** Validates in the browser. With `send` it posts to the server; without it nothing leaves the page. */
export default function Form({ fields, consent, submit, validate, done, send }: {
  fields: Field[]; consent: string; submit: string;
  validate: (v: Record<string, string>) => Errors; done: React.ReactNode;
  send?: (v: Record<string, string>) => Promise<boolean>;
}) {
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);
  const summary = useRef<HTMLDivElement>(null);

  if (sent) return <div className="notice" role="status">{done}</div>;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const values: Record<string, string> = {};
    data.forEach((v, k) => { if (typeof v === 'string') values[k] = v; });
    const found = validate(values);
    const file = data.get('reference');
    if (file instanceof File && file.size > 0 && (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024)) {
      found.reference = 'Attach an image of 5 MB or less.';
    }
    setErrors(found);
    if (Object.keys(found).length) setTimeout(() => summary.current?.focus());
    else if (!send || await send(values).catch(() => false)) setSent(true);
    else setFailed(true);
  }

  return (
    <form className="form" noValidate onSubmit={onSubmit}>
      {Object.keys(errors).length > 0 && (
        <div className="notice error" role="alert" tabIndex={-1} ref={summary}>
          <b>Please fix the following:</b>
          <ul>{Object.entries(errors).map(([k, m]) => <li key={k}><a href={`#f-${k}`}>{m}</a></li>)}</ul>
        </div>
      )}
      {fields.map((f) => {
        const props = { id: `f-${f.name}`, name: f.name, 'aria-invalid': !!errors[f.name], 'aria-describedby': errors[f.name] ? `e-${f.name}` : undefined };
        return (
          <div key={f.name} className={f.area || f.wide ? 'field wide' : 'field'}>
            <label htmlFor={props.id}>{f.label}{f.optional && ' (optional)'}</label>
            {f.area
              ? <textarea {...props} rows={4} maxLength={2000} />
              : <input {...props} type={f.type ?? 'text'} autoComplete={f.auto} accept={f.accept} maxLength={f.type === 'file' ? undefined : 200} />}
            {errors[f.name] && <em id={`e-${f.name}`}>{errors[f.name]}</em>}
          </div>
        );
      })}
      <div className="check wide">
        <input id="f-consent" name="consent" type="checkbox" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'e-consent' : undefined} />
        <label htmlFor="f-consent">{consent}</label>
        {errors.consent && <em id="e-consent">{errors.consent}</em>}
      </div>
      {failed && <p className="notice error" role="alert">Not sent. Please try again in a few minutes.</p>}
      <button className="pill pill-ink" type="submit">{submit}</button>
    </form>
  );
}
