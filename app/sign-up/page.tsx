import type { Metadata } from 'next';
import Link from 'next/link';
import { customerSignUp } from '../account-actions';
import AccountForm from '../components/AccountForm';
import AuthCard from '../components/AuthCard';
import OtherSignIn from '../components/OtherSignIn';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Create account | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell>
      <AuthCard title="Join Craftifue" current="/sign-up">
        <AccountForm action={customerSignUp} fields={['name', 'email', 'newPassword']} submit="Create account" />
        <p><Link href="/forgot-password">Forgot password?</Link></p>
        <OtherSignIn />
      </AuthCard>
    </Shell>
  );
}
