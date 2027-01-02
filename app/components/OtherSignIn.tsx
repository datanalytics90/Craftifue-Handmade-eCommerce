import { emailReady } from '@/lib/mail';
import { getSettings } from '@/lib/settings';
import CodeSignIn from './CodeSignIn';

/** Sign in without a password. Shows only when switched on in Settings and email is set up. */
export default async function OtherSignIn() {
  const s = await getSettings();
  if (s.emailOtpEnabled !== 'true' || !emailReady()) return null;
  return (
    <div className="other-signin">
      <p className="or">or</p>
      <CodeSignIn />
    </div>
  );
}
