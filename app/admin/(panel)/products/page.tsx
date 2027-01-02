import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { formatINR } from '@/lib/money';

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = (await searchParams).q ?? '';
  const rows = await query<{ id: string; name: string; category: string; price: number; stock: number; active: boolean }>(
    `select p.id, p.name, c.name category, p.price, p.stock, p.active from "Product" p join "Category" c on c.id = p."categoryId"
     where lower(p.name) like lower('%' || $1 || '%') order by p.name`, [q]);
  return (
    <>
      <div className="bar"><h1>Products</h1><Link className="pill pill-ink" href="/admin/products/new">Add product</Link></div>
      <form className="bar"><input name="q" defaultValue={q} aria-label="Search products" placeholder="Search by name" /><button className="pill pill-ink small">Search</button></form>
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Stock</th><th>On site</th></tr></thead>
        <tbody>{rows.map((p) => <tr key={p.id}><td><Link href={`/admin/products/${p.id}`}>{p.name}</Link></td><td>{p.category}</td><td>{formatINR(p.price)}</td><td>{p.stock}</td><td>{p.active ? 'Yes' : 'Hidden'}</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p>No products found.</p>}
    </>
  );
}
