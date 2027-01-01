import type { Metadata } from 'next';
import Link from 'next/link';
import { chooseNewPassword } from '../account-actions';
import AccountForm from '../components/AccountForm';
import AuthCard from '../components/AuthCard';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'New password | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['New password']]}>
      <AuthCard title="Choose a new password">
        <AccountForm action={chooseNewPassword} fields={['newPassword', 'confirm']} submit="Change password" />
        <p><Link href="/forgot-password">Ask for a new link</Link></p>
      </AuthCard>
    </Shell>
  );
}
