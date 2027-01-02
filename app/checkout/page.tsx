import type { Metadata } from 'next';
import Link from 'next/link';
import { currentCustomer } from '@/lib/auth';
import { query } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import CheckoutForm from '../components/CheckoutForm';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Checkout | Craftifue', robots: { index: false } };
export default async function Page() {
  const user = await currentCustomer();
  const [address] = user ? await query('select name, phone, line1, line2, landmark, city, state, pincode from "Address" where "userId" = $1 order by "isDefault" desc limit 1', [user.id]) : [];
  return (
    <Shell crumbs={[['Cart', '/cart'], ['Checkout']]}>
      <div className="page-head"><h1>Checkout</h1>{!user && <p><Link className="link" href="/sign-in">Sign in</Link> to see your orders later, or continue as a guest.</p>}</div>
      <CheckoutForm email={user?.email ?? ''} address={address ?? {}} whatsappOn={(await getSettings()).whatsappEnabled === 'true'} />
    </Shell>
  );
}
