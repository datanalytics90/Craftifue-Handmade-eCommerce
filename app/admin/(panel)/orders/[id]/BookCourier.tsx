'use client';
import { useActionState } from 'react';
import { sendToCourier } from '../../../actions';

export default function BookCourier({ id }: { id: string }) {
  const [message, action, busy] = useActionState(sendToCourier, '');
  const field = (name: string, label: string, value: string) => <label>{label}<input name={name} defaultValue={value} inputMode="decimal" required /></label>;
  return (
    <form action={action} className="stack">
      <input type="hidden" name="id" value={id} />
      {field('weight', 'Parcel weight (kg)', '0.5')}
      {field('length', 'Length (cm)', '20')}
      {field('breadth', 'Breadth (cm)', '15')}
      {field('height', 'Height (cm)', '10')}
      <button className="pill pill-ink small" disabled={busy}>{busy ? 'Booking…' : 'Send to Shiprocket'}</button>
      <p role="status">{message}</p>
    </form>
  );
}
