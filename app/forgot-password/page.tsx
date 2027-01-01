import type { Metadata } from 'next';
import Link from 'next/link';
import { forgotPassword } from '../account-actions';
import AccountForm from '../components/AccountForm';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Forgot password | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['Forgot password']]}>
      <div className="page-head"><h1>Forgot password</h1></div>
      <div className="section tight account">
        <p>Enter your account email and we will send a link to choose a new password.</p>
        <AccountForm action={forgotPassword.bind(null, 'customer')} fields={['email']} submit="Send reset link" />
        <p><Link href="/sign-in">Back to sign in</Link></p>
      </div>
    </Shell>
  );
}
