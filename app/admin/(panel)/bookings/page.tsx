import { requireAdmin } from '@/lib/auth';
import { optional } from '@/lib/extras';
import { setBooking } from '../../actions';

const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

export default async function Bookings() {
  await requireAdmin();
  const rows = await optional<{ id: string; title: string; startsAt: Date; name: string; email: string; phone: string; seats: number; status: string }>(
    `select b.id, w.title, w."startsAt", b.name, b.email, b.phone, b.seats, b.status from "WorkshopBooking" b join "Workshop" w on w.id = b."workshopId" order by w."startsAt" desc, b."createdAt" limit 500`);
  return (
    <>
      <h1>Workshop bookings</h1>
      <p>Confirm or cancel each request, and tell the person yourself. Cancelled seats become free again.</p>
      <div className="scroll"><table>
        <thead><tr><th>Workshop</th><th>Name</th><th>Contact</th><th>Seats</th><th>Status</th></tr></thead>
        <tbody>{rows.map((b) => (
          <tr key={b.id}><td>{b.title}<br /><small>{when.format(b.startsAt)}</small></td><td>{b.name}</td><td>{b.email}<br />{b.phone}</td><td>{b.seats}</td>
            <td><form action={setBooking} className="bar"><input type="hidden" name="id" value={b.id} />
              <select name="status" defaultValue={b.status} aria-label={`Status for ${b.name}`}><option>NEW</option><option>CONFIRMED</option><option>CANCELLED</option></select>
              <button className="pill pill-ink small">Save</button></form></td></tr>
        ))}</tbody>
      </table></div>
      {!rows.length && <p>No requests yet.</p>}
    </>
  );
}
