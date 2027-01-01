import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { currentCustomer } from '@/lib/auth';
import { customerSignOut } from '../account-actions';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Your account | Craftifue', robots: { index: false } };

export default async function Account() {
  const user = await currentCustomer();
  if (!user) redirect('/sign-in');
  return (
    <Shell crumbs={[['Your account']]}>
      <div className="page-head"><h1>Your account</h1></div>
      <div className="section tight account">
        <p>{user.name}<br />{user.email}</p>
        <form action={customerSignOut}><button className="pill pill-ink">Sign out</button></form>
      </div>
    </Shell>
  );
}
