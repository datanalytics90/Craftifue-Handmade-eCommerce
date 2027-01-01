import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { setReturn } from '../../actions';

export default async function Returns() {
  await requireAdmin();
  const rows = await query<{ id: string; orderId: string; number: string; reason: string; status: string; adminNote: string }>(
    `select r.id, r."orderId", o.number, r.reason, r.status::text, r."adminNote" from "ReturnRequest" r join "Order" o on o.id = r."orderId" order by r."createdAt" desc limit 200`);
  return (
    <>
      <h1>Returns</h1>
      <p>When goods are back, set the order to RETURNED to restock, and refund it in Razorpay.</p>
      <div className="scroll"><table><tbody>{rows.map((r) => (
        <tr key={r.id}><td><Link href={`/admin/orders/${r.orderId}`}>{r.number}</Link></td><td className="pre">{r.reason}</td>
          <td><form action={setReturn} className="bar"><input type="hidden" name="id" value={r.id} />
            <select name="status" defaultValue={r.status} aria-label="Return status">{['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'].map((s) => <option key={s}>{s}</option>)}</select>
            <input name="note" defaultValue={r.adminNote} placeholder="Note" aria-label="Note" /><button className="pill pill-ink small">Save</button></form></td></tr>
      ))}</tbody></table></div>
      {!rows.length && <p>No return requests.</p>}
    </>
  );
}
