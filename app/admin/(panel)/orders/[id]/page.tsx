import Link from 'next/link';
import Status from '../../../Status';
import { notFound } from 'next/navigation';
import { ORDER_STATUSES } from '@/lib/admin';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import type { Shipping } from '@/lib/orders';
import { orderMessage, waNumber } from '@/lib/whatsapp';
import { markPaidByHand, setOrderStatus, setTracking } from '../../../actions';
import { shiprocketReady } from '@/lib/shiprocket';
import BookCourier from './BookCourier';
import { getSettings } from '@/lib/settings';

export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const settings = await getSettings();
  const { id } = await params;
  const [o] = await query<{ id: string; number: string; email: string; total: number; shippingFee: number; codFee: number; discount: number; couponCode: string | null; status: string; paymentStatus: string; paymentMethod: string; shipping: Shipping; courier: string; trackingNumber: string; trackingUrl: string; notes: string; accessToken: string; whatsappOptIn: boolean; giftWrap?: boolean; giftMessage?: string; giftFee?: number }>('select * from "Order" where id = $1', [id]);
  if (!o) notFound();
  const items = await query<{ id: string; name: string; variantName: string; sku: string; quantity: number; price: number; customization: string }>('select * from "OrderItem" where "orderId" = $1', [id]);
  const payments = await query<{ id: string; razorpayPaymentId: string; status: string; amount: number }>('select * from "Payment" where "orderId" = $1', [id]);
  const events = await query<{ id: string; status: string; note: string; createdAt: Date }>('select id, status::text, note, "createdAt" from "OrderEvent" where "orderId" = $1 order by "createdAt"', [id]);
  const sent = await query<{ id: string; kind: string; status: string; error: string }>('select id, kind, status, error from "WhatsAppLog" where "orderId" = $1', [id]);
  const closed = o.status === 'CANCELLED' || o.status === 'RETURNED';
  return (
    <>
      <Link href="/admin/orders">All orders</Link>
      <div className="head"><h1>Order {o.number}</h1><span><Status value={o.paymentStatus} /> <Status value={o.status} /></span></div>
      <div className="split">
        <div className="column">
          <section className="card-a">
            <h2>Items</h2>
          <div className="scroll"><table><tbody>{items.map((i) => <tr key={i.id}><td>{i.name}<br /><small>{i.variantName}, {i.sku}</small>{i.customization && <p>Personalisation: {i.customization}</p>}</td><td>× {i.quantity}</td><td>{formatINR(i.price * i.quantity)}</td></tr>)}</tbody></table></div>
          <p>{o.paymentMethod}, {o.paymentStatus}. Total {formatINR(o.total)} (shipping {formatINR(o.shippingFee)}, COD fee {formatINR(o.codFee)}, discount {formatINR(o.discount)}{o.couponCode && ` with ${o.couponCode}`}).</p>
          {o.giftWrap && <p><b>Gift wrap this order</b> ({formatINR(o.giftFee ?? 0)}).{o.giftMessage && ` Card message: “${o.giftMessage}”`}</p>}
          </section>
          <section className="card-a">
            <h2>Status</h2>
          {closed && o.paymentStatus === 'PAID' && <p className="error">Paid order {o.status.toLowerCase()}: refund {formatINR(o.total)} in the Razorpay dashboard or by bank transfer.</p>}
          {closed ? <p>This order is {o.status.toLowerCase()}. Its stock has been returned.</p> : (
            <form action={setOrderStatus} className="bar">
              <input type="hidden" name="id" value={o.id} />
              <select name="status" defaultValue={o.status} aria-label="Status">{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              <button className="pill pill-ink small">Update status</button>
            </form>
          )}
          <p>Cancelling or returning puts the stock back. It does not refund money: refund paid orders in the Razorpay dashboard.</p>
          {!closed && o.paymentMethod === 'COD' && o.paymentStatus !== 'PAID' && <form action={markPaidByHand}><input type="hidden" name="id" value={o.id} /><button className="pill pill-ink small">Mark cash received</button></form>}
          </section>
          <section className="card-a">
          <h2>Dispatch</h2>
          {['CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status) && !o.trackingNumber && (settings.shiprocketEnabled === 'false' ? <p>Shiprocket booking is switched off in Settings. Type the courier details below.</p> : shiprocketReady() ? <BookCourier id={o.id} />
            : <p>Shiprocket is not connected. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in Vercel, or type the courier details below.</p>)}
          {o.courier && o.trackingNumber && o.status === 'CANCELLED' && <p className="error">Also cancel this shipment in Shiprocket.</p>}
          <form action={setTracking} className="stack">
            <input type="hidden" name="id" value={o.id} />
            <label>Courier<input name="courier" defaultValue={o.courier} /></label>
            <label>Tracking number<input name="trackingNumber" defaultValue={o.trackingNumber} /></label>
            <label>Tracking link (https://…)<input name="trackingUrl" defaultValue={o.trackingUrl} /></label>
            <label>Private notes<textarea name="notes" defaultValue={o.notes} rows={3} /></label>
            <button className="pill pill-ink small">Save</button>
          </form>
          </section>
        </div>
        <div className="column">
          <section className="card-a">
            <h2>Customer</h2>
          <p className="pre">{`${o.shipping.name}\n${[o.shipping.line1, o.shipping.line2, o.shipping.landmark].filter(Boolean).join(', ')}\n${o.shipping.city}, ${o.shipping.state} ${o.shipping.pincode}\n${o.shipping.phone}\n${o.email}`}</p>
          </section>
          {settings.whatsappEnabled === 'true' && <section className="card-a">
            <h2>WhatsApp</h2>
            <p>{o.whatsappOptIn ? 'The shopper asked for updates on WhatsApp.' : 'The shopper did not ask for WhatsApp updates.'}</p>
            {o.whatsappOptIn && <p><a className="pill pill-ink small" target="_blank" rel="noreferrer"
              href={`https://wa.me/${waNumber(o.shipping.phone)}?text=${encodeURIComponent(orderMessage({ ...o, name: o.shipping.name }, settings.whatsappOrderText))}`}>Send this update on WhatsApp</a></p>}
            {sent.map((w) => <p key={w.id}>Automatic {w.kind.toLowerCase()} message: {w.status}{w.error && `, ${w.error}`}</p>)}
          </section>}
          <section className="card-a">
          <h2>History</h2>
          {!events.length && <p className="empty">No history yet.</p>}
          <ul>{events.map((e) => <li key={e.id}>{e.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}: {e.status}, {e.note}</li>)}</ul>
          {payments.map((p) => <p key={p.id}>Razorpay payment {p.razorpayPaymentId}: {p.status}, {formatINR(p.amount)}</p>)}
          </section>
        </div>
      </div>
    </>
  );
}
