import { workshops } from '@/lib/extras';
import { formatINR } from '@/lib/money';
import { page } from '@/lib/seo';
import BookingForm from '../components/BookingForm';
import Shell from '../components/Shell';

export const metadata = page('Craft workshops', 'Online and in-person craft workshops from Craftifue. Request a seat and we will confirm it.', '/workshops');
export const revalidate = 60;

const when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

export default async function Workshops() {
  const list = await workshops();
  return (
    <Shell crumbs={[['Workshops']]}>
      <div className="page-head"><h1>Workshops</h1><p>Make something with us.</p></div>
      <div className="section tight"><div className="cards">
        {!list.length && <p>No workshops are scheduled right now.</p>}
        {list.map((w) => (
          <article key={w.id} className="info-card">
            <h2>{w.title}</h2>
            <p><b>{when.format(w.startsAt)}</b> (India time)</p>
            <p>{w.mode === 'ONLINE' ? 'Online' : 'In person'}{w.place && `: ${w.place}`}</p>
            {w.description && <p>{w.description}</p>}
            <p>{w.price ? `${formatINR(w.price)} per seat, paid after we confirm` : 'Free'} · {w.left} of {w.seats} seats left</p>
            <BookingForm workshop={w.id} left={w.left} />
          </article>
        ))}
      </div></div>
    </Shell>
  );
}
