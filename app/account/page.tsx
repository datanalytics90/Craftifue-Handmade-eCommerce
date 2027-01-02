import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { currentCustomer } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { customerSignOut } from '../account-actions';
import Shell from '../components/Shell';
import Rewards from './Rewards';
import { earlySales } from '@/lib/loyalty';

export const metadata: Metadata = { title: 'Your account | Craftifue', robots: { index: false } };

export default async function Account() {
  const user = await currentCustomer();
  if (!user) redirect('/sign-in');
  const orders = await query<{ accessToken: string; number: string; total: number; status: string; createdAt: Date }>(
    'select "accessToken", number, total, status::text, "createdAt" from "Order" where "userId" = $1 order by "createdAt" desc limit 50', [user.id]);
  const sales = await earlySales(user.id);
  return (
    <Shell crumbs={[['Your account']]}>
      <div className="page-head"><h1>Your account</h1></div>
      <div className="section tight account">
        <p>{user.name}<br />{user.email}</p>
        <h2>Your orders</h2>
        {orders.length ? <ul className="mini">{orders.map((o) => <li key={o.number}><span><Link href={`/order/${o.accessToken}`}>{o.number}</Link><br />{o.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}, {o.status.toLowerCase().replace('_', ' ')}</span><b>{formatINR(o.total)}</b></li>)}</ul> : <p>No orders yet. Orders you place while signed in appear here.</p>}
        {sales.length > 0 && <section><h2>Early access</h2><ul className="mini">{sales.map((c) => <li key={c.code}><span><b>{c.code}</b> {c.description}<br />Yours now. Opens to everyone on {c.startsAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })}.</span></li>)}</ul></section>}
        <Rewards userId={user.id} />
        <form action={customerSignOut}><button className="pill pill-ink">Sign out</button></form>
      </div>
    </Shell>
  );
}
