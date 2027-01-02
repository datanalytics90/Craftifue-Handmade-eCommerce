'use client';
import { PINCODE } from '@/lib/fields';
import { useState } from 'react';
import { checkPincode } from '../shop-actions';

export default function PincodeCheck() {
  const [pin, setPin] = useState('');
  const [answer, setAnswer] = useState('');
  return (
    <form className="pincheck" onSubmit={async (e) => { e.preventDefault(); setAnswer('Checking…'); setAnswer(await checkPincode(pin).catch(() => 'Could not check. Try again.')); }}>
      <label className="field">Check delivery to your pincode
        <span><input inputMode="numeric" autoComplete="postal-code" {...PINCODE} value={pin} onChange={(e) => { setPin(e.target.value); setAnswer(''); }} /><button className="pill pill-ink small">Check</button></span>
      </label>
      <p role="status">{answer}</p>
    </form>
  );
}
