import type { Metadata } from 'next';
import Link from 'next/link';
import { chooseNewPassword } from '../account-actions';
import AccountForm from '../components/AccountForm';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'New password | Craftifue', robots: { index: false } };
export default function Page() {
  return (
    <Shell crumbs={[['New password']]}>
      <div className="page-head"><h1>Choose a new password</h1></div>
      <div className="section tight account">
        <AccountForm action={chooseNewPassword} fields={['newPassword', 'confirm']} submit="Change password" />
        <p><Link href="/forgot-password">Ask for a new link</Link></p>
      </div>
    </Shell>
  );
}
