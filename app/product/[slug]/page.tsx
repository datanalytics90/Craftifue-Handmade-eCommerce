import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { slugify } from '@/lib/listing';
import { discountPercent, formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { getCatalog } from '@/lib/store';
import BuyBox from '../../components/BuyBox';
import ProductCard from '../../components/ProductCard';
import Reviews from '../../components/Reviews';
import Shell from '../../components/Shell';

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = async () => (await getCatalog()).map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getCatalog()).find((x) => x.slug === slug);
  return { title: p ? `${p.name} | Craftifue` : 'Craftifue' };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const demoProducts = await getCatalog();
  const p = demoProducts.find((x) => x.slug === slug);
  if (!p) notFound();
  const off = discountPercent(p.price, p.mrp);
  const related = demoProducts.filter((x) => x.slug !== slug && x.group === p.group)
    .concat(demoProducts.filter((x) => x.slug !== slug && x.group !== p.group && x.bestseller)).slice(0, 4);
  // The seeded placeholder sentence is for the shop owner, not for shoppers.
  const about = p.description?.split('This is sample catalogue text.')[0].trim();
  const details = [
    ...(about && about !== p.summary ? [['Description', about]] : []),
    ['Handmade variation', 'Colour, texture, size and finish can vary a little from piece to piece.'],
    ['Delivery and returns', 'Shipping is shown at checkout. See the shipping and returns policy page.'],
  ];
  return (
    <Shell crumbs={[['Shop', '/shop'], [p.category, `/category/${slugify(p.category)}`], [p.name]]}>
      <div className="product section tight">
        <div className="product-image"><img src={productPhoto(p)} alt={`Illustration of ${p.name}`} /></div>
        <div className="product-info">
          <Link className="tag" href={`/category/${slugify(p.category)}`}>{p.category}</Link>
          <h1>{p.name}</h1>
          <p className="price big"><strong>{formatINR(p.price)}</strong>{off && <span><s>{formatINR(p.mrp!)}</s> {off}% off</span>}</p>
          {p.summary && <p>{p.summary}</p>}
          {p.stock === 0 ? <p className="notice">Out of stock.</p> : <BuyBox product={p} />}
          <div className="accordions">
            {details.map(([title, text]) => <details key={title}><summary>{title}</summary><p>{text}</p></details>)}
          </div>
        </div>
      </div>
      <Reviews slug={p.slug} />
      <section className="section">
        <h2>You may also like</h2>
        <ul className="grid">{related.map((r) => <ProductCard key={r.slug} product={r} />)}</ul>
      </section>
    </Shell>
  );
}
