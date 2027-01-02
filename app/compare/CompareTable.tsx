'use client';
import Link from 'next/link';
import type { Product } from '@/lib/filter';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { useCatalog } from '../components/Catalog';
import { setList, useList } from '../components/useList';

const ROWS: [string, (p: Product) => string | undefined][] = [
  ['Price', (p) => formatINR(p.price)], ['MRP', (p) => (p.mrp && p.mrp > p.price ? formatINR(p.mrp) : formatINR(p.price))],
  ['Availability', (p) => (p.stock === 0 ? 'Sold out' : 'In stock')], ['Category', (p) => p.category],
  ['Good for', (p) => p.summary], ['Material', (p) => p.material], ['Size', (p) => p.dimensions], ['Care', (p) => p.care],
  ['Personalisation', (p) => (p.custom ? 'Available' : 'No')],
];

export default function CompareTable() {
  const all = useCatalog();
  const { list, ready } = useList('craftifue-compare');
  const chosen = list.map((s) => all.find((p) => p.slug === s)).filter((p): p is Product => !!p);
  if (!ready) return null;
  if (chosen.length < 2) return <div className="section tight empty"><p>Choose at least two products with “Compare”.</p><Link className="pill pill-ink" href="/shop">Browse the shop</Link></div>;
  return (
    <div className="section tight scroll">
      <table className="compare">
        <thead><tr><th scope="col"><span className="sr">Detail</span></th>{chosen.map((p) => (
          <th key={p.slug} scope="col"><Link href={`/product/${p.slug}`}><img src={productPhoto(p)} alt="" />{p.name}</Link>
            <button className="link" onClick={() => setList('craftifue-compare', (l) => l.filter((x) => x !== p.slug))}>Remove</button></th>
        ))}</tr></thead>
        <tbody>{ROWS.filter(([, get]) => chosen.some(get)).map(([label, get]) => <tr key={label}><th scope="row">{label}</th>{chosen.map((p) => <td key={p.slug}>{get(p) || 'Not listed'}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
