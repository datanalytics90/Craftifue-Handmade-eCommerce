import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';

export default async function Dashboard() {
  await requireAdmin();
  const [s] = await query<Record<string, string>>(`select
    (select count(*) from "Product" where active) products,
    (select count(*) from "Order") orders,
    (select coalesce(sum(total),0) from "Order" where "paymentStatus" = 'PAID') paid,
    (select count(*) from "AbandonedCart" where not recovered) carts,
    (select coalesce(sum(value),0) from "AbandonedCart" where not recovered) "cartValue",
    (select count(*) from "ContactMessage" where not handled) messages`);
  const low = await query<{ id: string; name: string; stock: number }>('select id, name, stock from "Product" where active and stock <= 5 order by stock, name');
  const cards = [['Active products', s.products, '/admin/products'], ['Orders', s.orders, '/admin/orders'], ['Paid sales', formatINR(Number(s.paid)), '/admin/orders'],
    ['Open saved carts', s.carts, '/admin/carts'], ['Value in open carts', formatINR(Number(s.cartValue)), '/admin/carts'], ['Messages to answer', s.messages, '/admin/messages']];
  return (
    <>
      <h1>Dashboard</h1>
      <ul className="stats">{cards.map(([label, value, href]) => <li key={label}><Link href={href}><span>{label}</span><b>{value}</b></Link></li>)}</ul>
      <h2>Low stock (5 or fewer)</h2>
      {low.length ? <ul>{low.map((p) => <li key={p.id}><Link href={`/admin/products/${p.id}`}>{p.name}</Link>: {p.stock} left</li>)}</ul> : <p>Nothing is running low.</p>}
    </>
  );
}
