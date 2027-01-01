import type { Metadata } from 'next';
import { Checkout } from '../components/Forms';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Checkout | Craftifue', robots: { index: false } };
export default function Page() {
  return <Shell crumbs={[['Cart', '/cart'], ['Checkout']]}><div className="page-head"><h1>Checkout</h1></div><Checkout /></Shell>;
}
