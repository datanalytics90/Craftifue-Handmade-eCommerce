import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { change, dashboard } from '@/lib/dashboard';
import { formatINR } from '@/lib/money';
import Status from '../Status';

const dayLabel = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function Delta({ now, before, days }: { now: number; before: number; days: number }) {
  const c = change(now, before);
  if (c === null) return <small>No sales in the {days} days before</small>;
  return <small className={c < 0 ? 'down' : 'up'}>{c < 0 ? '▼' : '▲'} {Math.abs(c)}% on the {days} days before</small>;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requireAdmin();
  const asked = Number((await searchParams).days);
  const days = [7, 30, 90].includes(asked) ? asked : 30;
  const { totals: t, daily, statuses, top, recent, low, counts: c } = await dashboard(days);
  const max = Math.max(1, ...daily.map((d) => d.value));
  const most = Math.max(1, ...statuses.map((s) => s.n));
  const attention: [number, string, string][] = [
    [c.refunds, 'paid orders cancelled, refund due', '/admin/orders'], [c.returns, 'return requests to answer', '/admin/returns'],
    [c.messages, 'messages to answer', '/admin/messages'], [c.reviews, 'reviews waiting for approval', '/admin/reviews'],
    [c.questions, 'assistant questions it could not answer', '/admin/assistant?show=unanswered'], [c.lowStock, 'products with 5 or fewer in stock', '/admin/products'],
  ];
  const waiting = attention.filter(([n]) => n > 0);
  const small: [string, string, string, string][] = [
    ['Paid sales, all time', formatINR(c.paid), '/admin/orders', 'Orders marked paid, cancelled ones too'],
    ['Active products', String(c.products), '/admin/products', `${c.lowStock} running low`],
    ['Customers', String(c.customers), '/admin/customers', `${c.newCustomers} new in ${days} days`],
    ['Open saved carts', String(c.carts), '/admin/carts', `${formatINR(c.cartValue)} not yet ordered`],
    ['Subscribers', String(c.subscribers), '/admin/analytics', 'On the email list'],
  ];

  return (
    <>
      <div className="head">
        <div><h1>Dashboard</h1><p>Order value counts every order except cancelled and unpaid ones, by Indian time.</p></div>
        <nav className="segment" aria-label="Period">{[7, 30, 90].map((d) => <Link key={d} href={`/admin?days=${d}`} aria-current={d === days ? 'page' : undefined}>{d} days</Link>)}</nav>
      </div>

      <section className="kpis">
        <div className="kpi hero"><span>Order value, last {days} days</span><b>{formatINR(t.value)}</b><Delta now={t.value} before={t.prevValue} days={days} /></div>
        <div className="kpi"><span>Orders</span><b>{t.orders}</b><Delta now={t.orders} before={t.prevOrders} days={days} /></div>
        <div className="kpi"><span>Average order</span><b>{t.orders ? formatINR(Math.round(t.value / t.orders)) : '–'}</b><small>{t.online} online, {t.cod} cash on delivery</small></div>
        <div className="kpi"><span>Today</span><b>{formatINR(t.todayValue)}</b><small>{t.todayOrders} order{t.todayOrders === 1 ? '' : 's'}</small></div>
      </section>

      <section className="split">
        <div className="card-a">
          <h2>Sales by day</h2>
          <div className="chart" role="img" aria-label={`Order value for each of the last ${days} days. Highest day ${formatINR(Math.max(...daily.map((d) => d.value)))}.`}>
            <span className="peak">{formatINR(Math.max(...daily.map((d) => d.value)))}</span>
            <div className="bars">
              {daily.map((d) => (
                <i key={d.day} data-tip={`${dayLabel(d.day)}: ${formatINR(d.value)}, ${d.orders} order${d.orders === 1 ? '' : 's'}`}>
                  <b style={{ height: `${(d.value / max) * 100}%` }} />
                </i>
              ))}
            </div>
            <p><span>{dayLabel(daily[0]!.day)}</span><span>{dayLabel(daily[Math.floor(days / 2)]!.day)}</span><span>Today</span></p>
          </div>
          <details>
            <summary>Show as a table</summary>
            <div className="scroll"><table><thead><tr><th>Day</th><th>Orders</th><th>Value</th></tr></thead>
              <tbody>{daily.filter((d) => d.orders).map((d) => <tr key={d.day}><td>{dayLabel(d.day)}</td><td>{d.orders}</td><td>{formatINR(d.value)}</td></tr>)}</tbody></table></div>
          </details>
        </div>
        <div className="card-a">
          <h2>Needs your attention</h2>
          {waiting.length
            ? <ul className="todo">{waiting.map(([n, label, href]) => <li key={label}><Link href={href}><b>{n}</b>{label}</Link></li>)}</ul>
            : <p className="empty">Nothing is waiting for you.</p>}
        </div>
      </section>

      <section className="tiles-a">
        {small.map(([label, value, href, note]) => <Link key={label} href={href} className="kpi"><span>{label}</span><b>{value}</b><small>{note}</small></Link>)}
      </section>

      <section className="split even">
        <div className="card-a">
          <h2>Orders by status</h2>
          {statuses.length
            ? <ul className="meters">{statuses.map((s) => <li key={s.status}><Status value={s.status} /><i><b style={{ width: `${(s.n / most) * 100}%` }} /></i><span>{s.n}</span></li>)}</ul>
            : <p className="empty">No orders yet.</p>}
        </div>
        <div className="card-a">
          <h2>Best sellers, last {days} days</h2>
          {top.length
            ? <ul className="rank">{top.map((p) => <li key={p.name}><span>{p.name}<small>{p.units} sold</small></span><b>{formatINR(p.value)}</b></li>)}</ul>
            : <p className="empty">No sales in this period.</p>}
        </div>
      </section>

      <section className="split">
        <div className="card-a">
          <h2>Latest orders</h2>
          {recent.length
            ? <div className="scroll"><table>
              <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>{recent.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td>{o.email}</td><td>{formatINR(o.total)}</td><td><Status value={o.status} /></td></tr>)}</tbody>
            </table></div>
            : <p className="empty">No orders yet.</p>}
        </div>
        <div className="card-a">
          <h2>Low stock</h2>
          {low.length
            ? <ul className="rank">{low.map((p) => <li key={p.id}><Link href={`/admin/products/${p.id}`}>{p.name}</Link><b>{p.stock} left</b></li>)}</ul>
            : <p className="empty">Nothing is running low.</p>}
        </div>
      </section>
    </>
  );
}
