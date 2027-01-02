'use client';
import { useState } from 'react';
import AdminForm from '../../AdminForm';
import { saveSettings } from '../../actions';

export type Field = { key: string; label: string; value: string; kind: 'switch' | 'select' | 'text' | 'textarea'; options?: string[] };
export type Tab = { name: string; status?: { label: string; value: string }[]; fields: Field[] };

export default function SettingsTabs({ tabs }: { tabs: Tab[] }) {
  const [open, setOpen] = useState(tabs[0]!.name);
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Setting groups">
        {tabs.map((t) => <button key={t.name} type="button" role="tab" aria-selected={open === t.name} className="chip" onClick={() => setOpen(t.name)}>{t.name}</button>)}
      </div>
      {/* Every tab stays in the form, so one Save keeps them all. */}
      <AdminForm action={saveSettings} submit="Save settings">
        {tabs.map((t) => (
          <div key={t.name} role="tabpanel" aria-label={t.name} className="stack" hidden={open !== t.name}>
            {t.status?.map((s) => <p key={s.label} className="tab-status">{s.label}: <b>{s.value}</b></p>)}
            {t.fields.map((f) => f.kind === 'switch' ? (
              <label key={f.key} className="switch">
                <input type="checkbox" role="switch" name={f.key} value="true" defaultChecked={f.value === 'true'} />
                <span>{f.label}</span>
                {/* Sent after the checkbox, so it only counts when the switch is off. */}
                <input type="hidden" name={f.key} value="false" />
              </label>
            ) : (
              <label key={f.key}>{f.label}{f.kind === 'select'
                ? <select name={f.key} defaultValue={f.value}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
                : f.kind === 'textarea' ? <textarea name={f.key} defaultValue={f.value} rows={3} maxLength={500} />
                : <input name={f.key} defaultValue={f.value} />}</label>
            ))}
          </div>
        ))}
      </AdminForm>
    </>
  );
}
