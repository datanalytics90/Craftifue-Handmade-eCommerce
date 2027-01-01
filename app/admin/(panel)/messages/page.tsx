import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { markMessage } from '../../actions';

export default async function Messages() {
  await requireAdmin();
  const rows = await query<{ id: string; name: string; email: string; phone: string; message: string; handled: boolean; createdAt: Date }>(
    'select * from "ContactMessage" order by handled, "createdAt" desc limit 200');
  return (
    <>
      <h1>Messages and custom orders</h1>
      <div className="scroll"><table>
        <thead><tr><th>From</th><th>Message</th><th>Received</th><th>State</th></tr></thead>
        <tbody>{rows.map((m) => (
          <tr key={m.id}>
            <td>{m.name}<br /><a href={`mailto:${m.email}`}>{m.email}</a><br />{m.phone}</td>
            <td className="pre">{m.message}</td>
            <td>{m.createdAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
            <td><form action={markMessage}><input type="hidden" name="id" value={m.id} /><button className="link">{m.handled ? 'Done, reopen' : 'Mark done'}</button></form></td>
          </tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No messages yet.</p>}
    </>
  );
}
