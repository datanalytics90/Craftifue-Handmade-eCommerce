import { ORDER_STATUSES } from '@/lib/admin';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { setOrderStatus } from '../../actions';

export default async function Orders() {
  await requireAdmin();
  const rows = await query<{ id: string; number: string; email: string; total: number; status: string; paymentStatus: string; createdAt: Date; items: string }>(
    `select o.id, o.number, o.email, o.total, o.status, o."paymentStatus", o."createdAt",
     (select string_agg(i.name || ' × ' || i.quantity, ', ') from "OrderItem" i where i."orderId" = o.id) items
     from "Order" o order by o."createdAt" desc limit 200`);
  return (
    <>
      <h1>Orders</h1>
      <p>Changing a status here records it. It does not refund money, restock items or email the customer.</p>
      <div className="scroll"><table>
        <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>{rows.map((o) => (
          <tr key={o.id}>
            <td>{o.number}<br /><small>{o.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</small></td>
            <td>{o.email}</td><td>{o.items}</td><td>{formatINR(o.total)}</td><td>{o.paymentStatus}</td>
            <td><form action={setOrderStatus} className="bar">
              <input type="hidden" name="id" value={o.id} />
              <select name="status" defaultValue={o.status} aria-label={`Status of order ${o.number}`}>{ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
              <button className="pill pill-ink small">Save</button>
            </form></td>
          </tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No orders yet.</p>}
    </>
  );
}
