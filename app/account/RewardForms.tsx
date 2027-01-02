'use client';
import { useActionState } from 'react';
import { redeemPoints, saveBirthday } from '../account-actions';

export function RedeemForm({ balance, min }: { balance: number; min: number }) {
  const [state, action, busy] = useActionState(redeemPoints, {});
  // The component stays on the page after the points are spent, so the new code is not lost.
  return (
    <>
      {balance >= min && (
        <form action={action} className="coupon">
          <input name="points" type="number" min={min} max={balance} defaultValue={balance} aria-label="Points to redeem" />
          <button className="pill pill-ink small" disabled={busy}>Turn into a coupon</button>
        </form>
      )}
      <p role="status">{state.done ?? state.error}</p>
    </>
  );
}

export function BirthdayForm({ points }: { points: string }) {
  const [state, action, busy] = useActionState(saveBirthday, {});
  return (
    <form action={action} className="coupon">
      <label>Your birthday, for {points} points <input name="birthday" type="date" required /></label>
      <button className="pill pill-ink small" disabled={busy}>Save</button>
      <p role="status">{state.done ?? state.error}</p>
    </form>
  );
}
