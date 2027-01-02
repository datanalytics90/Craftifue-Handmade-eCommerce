import { requireAdmin } from '@/lib/auth';
import { optional } from '@/lib/extras';
import { emailReady } from '@/lib/mail';
import { sendStockAlerts } from '../../actions';

export default async function StockAlerts() {
  await requireAdmin();
  const rows = await optional<{ slug: string; name: string; waiting: number; stock: number }>(
    `select a.slug, coalesce(p.name, a.slug) name, count(*)::int waiting, coalesce((select sum(v.stock) from "Variant" v where v."productId" = p.id and v.active), 0)::int stock
     from "StockAlert" a left join "Product" p on p.slug = a.slug where a."notifiedAt" is null group by a.slug, p.id, p.name order by 3 desc`);
  return (
    <>
      <h1>Back-in-stock requests</h1>
      <p>People waiting for a sold-out product. Once it has stock, they get one email from the daily run, or now with the button.</p>
      {!emailReady() && <p className="error">Email is not set up, so nothing can be sent.</p>}
      <div className="scroll"><table>
        <thead><tr><th>Product</th><th>Waiting</th><th>Stock now</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.slug}><td>{r.name}</td><td>{r.waiting}</td><td>{r.stock}</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p>Nobody is waiting.</p>}
      {rows.some((r) => r.stock > 0) && <form action={sendStockAlerts}><button className="pill pill-ink">Email those now in stock</button></form>}
    </>
  );
}
