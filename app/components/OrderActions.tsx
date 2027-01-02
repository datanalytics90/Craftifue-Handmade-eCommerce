'use client';
import { useActionState, useState } from 'react';
import { cancelOrder, payOnDelivery, requestReturn, retryPayment } from '../shop-actions';
import { pay } from './pay';

export function PendingPayment({ token }: { token: string }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function online() {
    setBusy(true);
    const details = await retryPayment(token);
    if (details) await pay(token, details);
    else setMessage('The payment page could not open. Nothing was charged. Try again, or pay on delivery.');
    setBusy(false);
  }
  async function cod() {
    setBusy(true);
    const error = await payOnDelivery(token);
    if (!error) window.location.reload();
    setMessage(error);
    setBusy(false);
  }
  return (
    <div className="notice">
      <p><b>Your order is saved.</b> Complete the payment to confirm it.</p>
      <div className="bar"><button className="pill pill-ink" disabled={busy} onClick={online}>Pay now</button><button className="link" disabled={busy} onClick={cod}>Pay cash on delivery instead</button></div>
      <p role="alert">{message}</p>
    </div>
  );
}

export function CancelOrder({ token }: { token: string }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function cancel() {
    if (!window.confirm('Cancel this order?')) return;
    setBusy(true);
    const error = await cancelOrder(token);
    if (!error) return window.location.reload();
    setMessage(error);
    setBusy(false);
  }
  return <div className="stack"><button className="link" disabled={busy} onClick={cancel}>Cancel order</button><p role="alert">{message}</p></div>;
}

export function ReturnForm({ token }: { token: string }) {
  const [message, action, busy] = useActionState(requestReturn.bind(null, token), '');
  return (
    <form action={action} className="stack"><label>Reason for return<textarea name="reason" required minLength={5} maxLength={500} rows={3} /></label>
      <button className="pill pill-ink small" disabled={busy}>Request return</button><p role="status">{message}</p></form>
  );
}
