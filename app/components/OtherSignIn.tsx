import { emailReady } from '@/lib/mail';
import { googleReady } from '@/lib/google';
import { getSettings } from '@/lib/settings';
import CodeSignIn from './CodeSignIn';

const PROBLEMS: Record<string, string> = {
  google: 'Google sign-in did not finish. Please try again.',
  staff: 'Staff accounts sign in with their password on the admin page.',
  blocked: 'This account cannot sign in. Please contact us.',
};

/** The password-free ways in. Each shows only when switched on in Settings and set up on the server. */
export default async function OtherSignIn({ error }: { error?: string }) {
  const s = await getSettings();
  const google = s.googleSignInEnabled === 'true' && googleReady();
  const code = s.emailOtpEnabled === 'true' && emailReady();
  return (
    <>
      {error && PROBLEMS[error] && <p className="notice error" role="alert">{PROBLEMS[error]}</p>}
      {(google || code) && (
        <div className="other-signin">
          <p className="or">or</p>
          {/* A full page load: this leaves the site. */}
          {google && <a className="pill google" href="/api/auth/google"><img src="/brand/google-g.svg" alt="" width={18} height={18} />Continue with Google</a>}
          {code && <CodeSignIn />}
        </div>
      )}
    </>
  );
}
