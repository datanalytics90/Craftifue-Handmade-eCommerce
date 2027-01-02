import type { Metadata } from 'next';
import Link from 'next/link';
import { customerSignIn } from '../account-actions';
import AccountForm from '../components/AccountForm';
import AuthCard from '../components/AuthCard';
import OtherSignIn from '../components/OtherSignIn';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Sign in | Craftifue', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <Shell>
      <AuthCard title="Welcome back" current="/sign-in">
        <AccountForm action={customerSignIn} fields={['email', 'password']} submit="Sign in" />
        <p><Link href="/forgot-password">Forgot password?</Link></p>
        <OtherSignIn error={error} />
      </AuthCard>
    </Shell>
  );
}
