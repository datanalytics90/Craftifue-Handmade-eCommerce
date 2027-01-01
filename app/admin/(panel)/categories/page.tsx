import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { createCategory, toggleCategory } from '../../actions';

export default async function Categories() {
  await requireAdmin();
  const rows = await query<{ id: string; name: string; active: boolean; products: string }>(
    'select c.id, c.name, c.active, (select count(*) from "Product" p where p."categoryId" = c.id) products from "Category" c order by c.name');
  return (
    <>
      <h1>Categories</h1>
      <form action={createCategory} className="bar"><input name="name" aria-label="New category name" placeholder="New category name" required /><button className="pill pill-ink small">Add category</button></form>
      <div className="scroll"><table>
        <thead><tr><th>Name</th><th>Products</th><th>On site</th></tr></thead>
        <tbody>{rows.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.products}</td><td><form action={toggleCategory}><input type="hidden" name="id" value={c.id} /><button className="link">{c.active ? 'Shown, hide' : 'Hidden, show'}</button></form></td></tr>)}</tbody>
      </table></div>
    </>
  );
}
