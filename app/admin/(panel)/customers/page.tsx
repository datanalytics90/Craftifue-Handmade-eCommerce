import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { toggleCustomer } from '../../actions';

export default async function Customers() {
  await requireAdmin();
  const rows = await query<{ id: string; name: string; email: string; blocked: boolean; orders: number; spent: number }>(
    `select u.id, u.name, u.email, u.blocked, count(o.id)::int orders, coalesce(sum(o.total) filter (where o."paymentStatus" = 'PAID'), 0)::int spent
     from "User" u left join "Order" o on o."userId" = u.id where u.role = 'CUSTOMER' group by u.id order by u."createdAt" desc limit 500`);
  return (
    <>
      <h1>Customers</h1>
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Email</th><th>Orders</th><th>Paid</th><th>Access</th></tr></thead>
        <tbody>{rows.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td>{u.orders}</td><td>{formatINR(u.spent)}</td>
          <td><form action={toggleCustomer}><input type="hidden" name="id" value={u.id} /><button className="pill pill-ink small">{u.blocked ? 'Unblock' : 'Block'}</button></form></td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p>No customers yet.</p>}
    </>
  );
}
