import type { Metadata } from 'next';
import Link from 'next/link';
import { customerSignUp } from '../account-actions';
import AccountForm from '../components/AccountForm';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Create account | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['Create account']]}>
      <div className="page-head"><h1>Create account</h1></div>
      <div className="section tight account">
        <AccountForm action={customerSignUp} fields={['name', 'email', 'newPassword']} submit="Create account" />
        <p>Have an account? <Link href="/sign-in">Sign in</Link></p>
        <p><Link href="/forgot-password">Forgot password?</Link></p>
      </div>
    </Shell>
  );
}
