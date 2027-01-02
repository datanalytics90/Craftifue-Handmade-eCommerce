import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { metrics, ratio } from '@/lib/metrics';
import { formatINR } from '@/lib/money';

const pct = (a: number, b: number) => { const r = ratio(a, b); return r === null ? '–' : `${r}%`; };

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const m = await metrics(days);
  const stats: [string, string][] = [
    ['Revenue', formatINR(m.orders.revenue)], ['Orders', String(m.orders.orders)],
    ['Average order value', m.orders.orders ? formatINR(Math.round(m.orders.revenue / m.orders.orders)) : '–'],
    ['Conversion rate', pct(m.sessions.bought, m.sessions.all)], ['Repeat purchase rate', pct(m.orders.repeat, m.orders.customers)],
    ['Product view to cart', pct(m.sessions.carted, m.sessions.viewed)], ['Checkout completion', pct(m.sessions.bought, m.sessions.checkout)],
    ['Cart abandonment (saved carts)', pct(m.carts.saved - m.carts.recovered, m.carts.saved)],
    ['Search to product click', pct(m.sessions.searchClicked, m.sessions.searched)], ['Conversion after using assistant', pct(m.sessions.aiBought, m.sessions.ai)],
    ['Assistant questions answered', pct(m.ai.answered, m.ai.asked)], ['Answers you marked correct', pct(m.ai.correct, m.ai.checked)],
    ['Support response time', m.support.hours === null ? '–' : `${m.support.hours} h`],
  ];
  return (
    <>
      <h1>Analytics</h1>
      <p className="bar">{[7, 30, 90].map((d) => <Link key={d} href={`/admin/analytics?days=${d}`} aria-current={d === days ? 'page' : undefined}>{d === days ? <b>Last {d} days</b> : `Last ${d} days`}</Link>)}</p>
      <div className="stats">{stats.map(([label, value]) => <div key={label}><b>{value}</b>{label}</div>)}</div>
      <p>{m.sessions.all} visits, {m.carts.saved} saved carts ({formatINR(m.carts.value)} not yet ordered, {m.carts.reminded} reminded), {m.support.messages} messages ({m.support.handled} done). Orders exclude cancelled and unpaid ones. A dash means there is no data yet. Visit figures start from the day this page went live.</p>
      <h2>Cart reminders</h2>
      <div className="stats">
        <div><b>{m.carts.reminded}</b>Carts reminded</div>
        <div><b>{m.reminders.orders}</b>Orders after a reminder (7 days)</div>
        <div><b>{formatINR(m.reminders.revenue)}</b>Sales after a reminder</div>
        <div><b>{pct(m.reminders.orders, m.carts.reminded)}</b>Reminded carts that ordered</div>
      </div>
      <p>An order counts when it is placed within 7 days of a reminder to the same email. Some of these shoppers might have bought without it. Counting starts the day this report went live.</p>
      <h2>Product performance</h2>
      <div className="scroll"><table>
        <thead><tr><th>Product</th><th>Views</th><th>Added to cart</th><th>Units sold</th><th>Sales</th></tr></thead>
        <tbody>{m.products.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.views}</td><td>{p.carts}</td><td>{p.units}</td><td>{formatINR(p.revenue)}</td></tr>)}</tbody>
      </table></div>
      {!m.products.length && <p>No activity yet.</p>}
    </>
  );
}
