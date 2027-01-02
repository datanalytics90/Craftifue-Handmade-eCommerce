import Link from 'next/link';
import Status from '../../Status';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { releaseExpired } from '@/lib/orders';

export default async function Orders() {
  await requireAdmin();
  await releaseExpired();
  const rows = await query<{ id: string; number: string; email: string; total: number; status: string; paymentStatus: string; paymentMethod: string; createdAt: Date; items: string }>(
    `select o.id, o.number, o.email, o.total, o.status::text, o."paymentStatus"::text, o."paymentMethod"::text, o."createdAt",
     (select string_agg(i.name || ' × ' || i.quantity, ', ') from "OrderItem" i where i."orderId" = o.id) items
     from "Order" o order by o."createdAt" desc limit 200`);
  return (
    <>
      <h1>Orders</h1>
      <div className="scroll"><table>
        <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>{rows.map((o) => (
          <tr key={o.id}>
            <td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link><br /><small>{o.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</small></td>
            <td>{o.email}</td><td>{o.items}</td><td>{formatINR(o.total)}</td><td>{o.paymentMethod} <Status value={o.paymentStatus} /></td><td><Status value={o.status} />{o.status === 'CANCELLED' && o.paymentStatus === 'PAID' && <><br /><b className="error">Refund due</b></>}</td>
          </tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No orders yet.</p>}
    </>
  );
}
