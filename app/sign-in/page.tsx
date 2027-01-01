import type { Metadata } from 'next';
import Link from 'next/link';
import { customerSignIn } from '../account-actions';
import AccountForm from '../components/AccountForm';
import AuthCard from '../components/AuthCard';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Sign in | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['Sign in']]}>
      <AuthCard title="Sign in">
        <AccountForm action={customerSignIn} fields={['email', 'password']} submit="Sign in" />
        <p><Link href="/forgot-password">Forgot password?</Link></p>
        <p>New here? <Link href="/sign-up">Create an account</Link></p>
      </AuthCard>
    </Shell>
  );
}
