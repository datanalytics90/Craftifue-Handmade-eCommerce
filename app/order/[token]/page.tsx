import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentCustomer } from '@/lib/auth';
import { hasDb, query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import type { Shipping } from '@/lib/orders';
import { CancelOrder, ReturnForm, PendingPayment } from '../../components/OrderActions';
import Shell from '../../components/Shell';
import { Track } from '../../components/Extras';

export const metadata: Metadata = { title: 'Your order | Craftifue', robots: { index: false, follow: false }, referrer: 'no-referrer' };
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace('_', ' ');
const when = (d: Date) => d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [o] = hasDb() ? await query<{ id: string; number: string; status: string; paymentStatus: string; paymentMethod: string; userId: string | null; subtotal: number; discount: number; shippingFee: number; codFee: number; giftFee?: number; giftMessage?: string; tax: number; taxInclusive: boolean; total: number; shipping: Shipping; courier: string; trackingNumber: string; trackingUrl: string }>(
    'select * from "Order" where "accessToken" = $1', [token]) : [];
  if (!o) notFound();
  const items = await query<{ id: string; name: string; variantName: string; quantity: number; price: number; customization: string }>('select * from "OrderItem" where "orderId" = $1', [o.id]);
  const events = await query<{ id: string; status: string; createdAt: Date }>('select id, status::text, "createdAt" from "OrderEvent" where "orderId" = $1 order by "createdAt"', [o.id]);
  const user = await currentCustomer();
  const sums: [string, string][] = [['Subtotal', formatINR(o.subtotal)], ...(o.discount ? [['Discount', `−${formatINR(o.discount)}`] as [string, string]] : []),
    ['Shipping', o.shippingFee ? formatINR(o.shippingFee) : 'Free'], ...(o.codFee ? [['Cash on delivery fee', formatINR(o.codFee)] as [string, string]] : []), ...(o.giftFee ? [['Gift wrap', formatINR(o.giftFee)] as [string, string]] : []), [o.taxInclusive ? 'GST included' : 'GST', formatINR(o.tax)]];
  return (
    <Shell crumbs={[['Order ' + o.number]]}>
      {!['PENDING_PAYMENT', 'CANCELLED'].includes(o.status) && <Track type="purchase" once={o.number} />}
      <div className="page-head"><h1>{o.status === 'PENDING_PAYMENT' ? 'Almost done' : o.status === 'CANCELLED' ? 'Order cancelled' : 'Thank you'}</h1>
        <p>Order {o.number}. {o.paymentStatus === 'PAID' ? 'Paid.' : o.paymentMethod === 'COD' && o.status !== 'CANCELLED' ? 'Pay cash on delivery.' : ''}</p></div>
      <div className="split section tight">
        <div className="checkout-fields">
          {o.status === 'PENDING_PAYMENT' && <PendingPayment token={token} />}
          {o.status === 'CANCELLED' && o.paymentStatus === 'PAID' && <p className="notice">Your payment will be refunded to the original payment method.</p>}
          {o.status === 'CANCELLED' && o.paymentStatus !== 'PAID' && <p className="notice">No payment was taken. <Link className="link" href="/shop">Order again</Link></p>}
          <h2>Progress</h2>
          <ol className="timeline">{events.map((e) => <li key={e.id}><b>{label(e.status)}</b> <span>{when(e.createdAt)}</span></li>)}</ol>
          {o.trackingNumber && <p>{o.courier} tracking: {o.trackingUrl.startsWith('https://') ? <a className="link" href={o.trackingUrl} rel="noreferrer">{o.trackingNumber}</a> : o.trackingNumber}</p>}
          <h2>Delivering to</h2>
          <p>{o.shipping.name}<br />{[o.shipping.line1, o.shipping.line2, o.shipping.landmark].filter(Boolean).join(', ')}<br />{o.shipping.city}, {o.shipping.state} {o.shipping.pincode}<br />{o.shipping.phone}</p>
          {o.status === 'DELIVERED' && user?.id === o.userId && <ReturnForm token={token} />}
          {['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status) && user && user.id === o.userId && <CancelOrder token={token} />}
        </div>
        <aside className="summary">
          <h2>Items</h2>
          <ul className="mini">{items.map((i) => <li key={i.id}><span>{i.name}{i.variantName !== 'Standard' && `, ${i.variantName}`} × {i.quantity}{i.customization && <><br />“{i.customization}”</>}</span><b>{formatINR(i.price * i.quantity)}</b></li>)}</ul>
          <dl>{sums.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}<div className="grand"><dt>Total</dt><dd>{formatINR(o.total)}</dd></div></dl>
        </aside>
      </div>
    </Shell>
  );
}
