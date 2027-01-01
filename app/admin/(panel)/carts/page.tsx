import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';
import { markCart } from '../../actions';

export default async function Carts() {
  await requireAdmin();
  const rows = await query<{ id: string; email: string; value: number; updatedAt: Date; recovered: boolean; items: { name: string; qty: number }[] }>(
    'select id, email, value, "updatedAt", recovered, items from "AbandonedCart" where consent order by recovered, "updatedAt" desc limit 200');
  return (
    <>
      <h1>Saved carts</h1>
      <p>Shoppers who saved a cart and agreed to be emailed. No reminder is sent automatically yet.</p>
      <div className="scroll"><table>
        <thead><tr><th>Email</th><th>Items</th><th>Value</th><th>Last saved</th><th>State</th></tr></thead>
        <tbody>{rows.map((c) => (
          <tr key={c.id}>
            <td><a href={`mailto:${c.email}`}>{c.email}</a></td>
            <td>{c.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</td>
            <td>{formatINR(c.value)}</td>
            <td>{c.updatedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
            <td>{c.recovered ? 'Closed' : <form action={markCart}><input type="hidden" name="id" value={c.id} /><button className="link">Mark closed</button></form>}</td>
          </tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No saved carts yet.</p>}
    </>
  );
}
