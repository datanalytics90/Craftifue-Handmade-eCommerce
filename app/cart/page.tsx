import type { Metadata } from 'next';
import CartView from '../components/CartView';
import Shell from '../components/Shell';

export const metadata: Metadata = { title: 'Your cart | Craftifue', robots: { index: false } };
export default function Cart() {
  return <Shell crumbs={[['Cart']]}><div className="page-head"><h1>Your cart</h1></div><CartView /></Shell>;
}
