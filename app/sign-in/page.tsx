import type { Metadata } from 'next';
import Link from 'next/link';
import { customerSignIn } from '../account-actions';
import AccountForm from '../components/AccountForm';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Sign in | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['Sign in']]}>
      <div className="page-head"><h1>Sign in</h1></div>
      <div className="section tight account">
        <AccountForm action={customerSignIn} fields={['email', 'password']} submit="Sign in" />
        <p><Link href="/forgot-password">Forgot password?</Link></p>
        <p>New here? <Link href="/sign-up">Create an account</Link></p>
      </div>
    </Shell>
  );
}
