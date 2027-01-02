import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { resources, type Field } from '@/lib/resources';
import { deleteResource, saveResource } from '../../../actions';
import AdminForm from '../../../AdminForm';
import ImageField from '../../products/[id]/ImageField';

type Row = Record<string, unknown> & { id: string };

function Input({ f, row, coupon, products }: { f: Field; row?: Row; coupon: boolean; products: { slug: string; name: string }[] }) {
  let v = row?.[f.name];
  if (f.type === 'products') {
    const chosen = String(v ?? '').split(',');
    return <fieldset className="picks"><legend>{f.label}</legend>{products.map((p) => <label key={p.slug} className="check"><input type="checkbox" name={f.name} value={p.slug} defaultChecked={chosen.includes(p.slug)} /> {p.name}</label>)}</fieldset>;
  }
  if (f.type === 'product') return <label>{f.label}<select name={f.name} defaultValue={String(v ?? '')} required={f.required}><option value="">Choose a product</option>{products.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</select></label>;
  if (f.type === 'check') return <label className="check"><input type="checkbox" name={f.name} defaultChecked={row ? !!v : !f.off} /> {f.label}</label>;
  if (f.type === 'image') return <ImageField initial={String(v ?? '')} label={f.label} />;
  if (f.type === 'rupees') v = v == null || (v === 0 && f.name === 'fee') ? '' : Number(v) / 100;
  if (coupon && f.name === 'value' && row?.type === 'FLAT') v = Number(v) / 100;
  // Stored as UTC, edited as Indian time.
  if (f.type === 'datetime') v = v ? new Date((v as Date).getTime() + 19_800_000).toISOString().slice(0, 16) : '';
  const value = String(v ?? '');
  return (
    <label>{f.label}
      {f.type === 'textarea' ? <textarea name={f.name} defaultValue={value} rows={10} required={f.required} />
        : f.type === 'select' ? <select name={f.name} defaultValue={value || f.options![0]}>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
        : f.type === 'datetime' ? <input type="datetime-local" name={f.name} defaultValue={value} />
        : <input name={f.name} defaultValue={value} required={f.required} inputMode={f.type === 'text' ? undefined : 'decimal'} />}
    </label>
  );
}

export default async function Manage({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { resource } = await params;
  const r = resources[resource];
  if (!r) notFound();
  const { edit } = await searchParams;
  const rows = await query<Row>(`select * from "${r.table}" order by ${r.order}`).catch((e: { code?: string }) => { if (e.code === '42P01') return null; throw e; });
  if (!rows) return <><h1>{r.title}</h1><p>The database needs update 004 before this page can be used.</p></>;
  const row = rows.find((x) => x.id === edit);
  const form = !!row || edit === 'new';
  const products = form && r.fields.some((f) => f.type === 'products' || f.type === 'product') ? await query<{ slug: string; name: string }>('select slug, name from "Product" where active order by name') : [];
  return (
    <>
      <h1>{r.title}</h1>
      {r.note && <p>{r.note}</p>}
      {form ? (
        <>
          <Link href={`/admin/manage/${resource}`}>Back to the list</Link>
          <AdminForm key={edit} action={saveResource.bind(null, resource, row?.id ?? null)} submit="Save">
            {r.fields.map((f) => <Input key={f.name} f={f} row={row} coupon={r.table === 'Coupon'} products={products} />)}
          </AdminForm>
          {row && resource === 'guides' && <p><a className="link" href={`/admin/guides/qr?slug=${String(row.slug)}`} download>Download the QR code for the box</a> · <a className="link" href={`/guides/${String(row.slug)}`} target="_blank">View the guide page</a></p>}
          {row && (
            <form action={deleteResource} className="bar">
              <input type="hidden" name="resource" value={resource} /><input type="hidden" name="id" value={row.id} />
              <label className="check"><input type="checkbox" name="confirm" required /> Delete this for good</label>
              <button className="pill pill-ink small">Delete</button>
            </form>
          )}
        </>
      ) : (
        <>
          <Link className="pill pill-ink" href="?edit=new">Add new</Link>
          <div className="scroll"><table><tbody>{rows.map((x) => (
            <tr key={x.id}><td><Link href={`?edit=${x.id}`}>{String(x[r.show])}</Link></td><td>{'active' in x ? (x.active ? 'Active' : 'Off') : ''}</td></tr>
          ))}</tbody></table></div>
          {!rows.length && <p>Nothing here yet.</p>}
        </>
      )}
    </>
  );
}
