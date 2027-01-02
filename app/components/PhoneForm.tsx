'use client';
import { EMAIL, MOBILE, NAME } from '@/lib/fields';
import { useActionState } from 'react';
import { addMobile, phoneSignIn } from '../phone-actions';

/** Sign in with a mobile number, or (`add`) attach one to the signed-in account. */
export default function PhoneForm({ add }: { add?: boolean }) {
  const [state, action, busy] = useActionState(add ? addMobile : phoneSignIn, {});
  const { step, mobile } = state;
  return (
    <details className="code-signin" open={!!(step || state.error || state.done) || undefined}>
      <summary>{add ? 'Add or change mobile number' : 'Sign in with your mobile number'}</summary>
      <form action={action} className="form">
        <label className="field wide">Mobile number<input name="mobile" type="tel" inputMode="numeric" {...MOBILE} autoComplete="tel-national" defaultValue={mobile} readOnly={!!step} /></label>
        {step === 'code' && <label className="field wide">Code from the SMS<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{4,10}" maxLength={10} required autoFocus /></label>}
        {step === 'details' && <>
          <label className="field wide">Your name<input name="name" {...NAME} autoComplete="name" /></label>
          <label className="field wide">Email, for order updates<input name="email" type="email" {...EMAIL} autoComplete="email" /></label>
        </>}
        {state.done && <p className="wide" role="status">{state.done}</p>}
        {state.error && <p className="wide error" role="alert">{state.error}</p>}
        <button className="pill pill-ink" disabled={busy}>{!step ? 'Send SMS code' : step === 'code' ? 'Confirm' : 'Create account'}</button>
        {step && <a className="link" href={add ? '/account' : '/sign-in'}>Start again</a>}
      </form>
    </details>
  );
}
