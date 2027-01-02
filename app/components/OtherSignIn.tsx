import { emailReady } from '@/lib/mail';
import { getSettings } from '@/lib/settings';
import { smsReady } from '@/lib/twilio';
import CodeSignIn from './CodeSignIn';
import PhoneForm from './PhoneForm';

/** Sign in without a password. Each way shows only when switched on in Settings and set up on the server. */
export default async function OtherSignIn() {
  const s = await getSettings();
  const email = s.emailOtpEnabled === 'true' && emailReady();
  const sms = s.smsOtpEnabled === 'true' && smsReady();
  if (!email && !sms) return null;
  return (
    <div className="other-signin">
      <p className="or">or</p>
      {sms && <PhoneForm />}
      {email && <CodeSignIn />}
    </div>
  );
}
