import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { slugify } from '@/lib/listing';
import { discountPercent, formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { getCatalog } from '@/lib/store';
import { siteUrl } from '@/lib/mail';
import { guides } from '@/lib/extras';
import { getSettings } from '@/lib/settings';
import PincodeCheck from '../../components/PincodeCheck';
import StockAlert from '../../components/StockAlert';
import { clip, page } from '@/lib/seo';
import JsonLd from '../../components/JsonLd';
import BuyBox from '../../components/BuyBox';
import ProductCard from '../../components/ProductCard';
import Reviews from '../../components/Reviews';
import Shell from '../../components/Shell';
import OfferBadge from '../../components/OfferBadge';
import AskButton from '../../components/AskButton';
import { Bundle, CompareButton, Picks, SaveButton, ViewTracker } from '../../components/Extras';

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = async () => (await getCatalog()).map((p) => ({ slug: p.slug }));

// The seeded placeholder sentence is for the shop owner, not for shoppers.
const aboutText = (text?: string | null) => text?.split('This is sample catalogue text.')[0].trim();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = (await getCatalog()).find((x) => x.slug === slug);
  if (!p) return {};
  const meta = page(p.name, clip(p.summary || aboutText(p.description) || `${p.name}, ${p.category} from Craftifue.`), `/product/${slug}`);
  return { ...meta, openGraph: { siteName: 'Craftifue', locale: 'en_IN', type: 'website', images: [productPhoto(p)] } };
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const demoProducts = await getCatalog();
  const p = demoProducts.find((x) => x.slug === slug);
  if (!p) notFound();
  const off = discountPercent(p.price, p.mrp);
  const related = demoProducts.filter((x) => x.slug !== slug && x.group === p.group)
    .concat(demoProducts.filter((x) => x.slug !== slug && x.group !== p.group && x.bestseller)).slice(0, 4);
  const about = aboutText(p.description);
  const [s, allGuides] = await Promise.all([getSettings(), guides()]);
  const guide = allGuides.find((g) => g.slug === slug);
  const details = [
    ...(about && about !== p.summary ? [['Description', about]] : []),
    ...(p.material ? [['Material', p.material]] : []),
    ...(p.dimensions ? [['Size', p.dimensions]] : []),
    ...(p.care ? [['Care', p.care]] : []),
    ['Handmade variation', 'Colour, texture, size and finish can vary a little from piece to piece.'],
    ['Delivery and returns', 'Shipping is shown at checkout. See the shipping and returns policy page.'],
  ];
  return (
    <Shell crumbs={[['Shop', '/shop'], [p.category, `/category/${slugify(p.category)}`], [p.name]]}>
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'Product', name: p.name, category: p.category, sku: p.slug, brand: { '@type': 'Brand', name: 'Craftifue' },
        description: p.summary || about || undefined, image: new URL(productPhoto(p), siteUrl()).href,
        offers: { '@type': 'Offer', itemCondition: 'https://schema.org/NewCondition', priceCurrency: 'INR', price: (p.price / 100).toFixed(2), url: `${siteUrl()}/product/${p.slug}`,
          availability: `https://schema.org/${p.stock === 0 ? 'OutOfStock' : 'InStock'}` },
      }} />
      <div className="product section tight">
        <div className="product-image"><img src={productPhoto(p)} alt={p.name} /></div>
        <div className="product-info">
          <Link className="tag" href={`/category/${slugify(p.category)}`}>{p.category}</Link>
          <h1>{p.name}</h1>
          <p className="price big"><strong>{formatINR(p.price)}</strong>{off && <span><s>{formatINR(p.mrp!)}</s> {off}% off</span>}</p>
          <OfferBadge offer={p.offer} />
          {p.summary && <p>{p.summary}</p>}
          {p.stock === 0 ? <><p className="notice">Out of stock.</p>{s.stockAlertsEnabled === 'true' && <StockAlert slug={p.slug} />}</> : <BuyBox product={p} />}
          {s.deliveryCheckEnabled === 'true' && <PincodeCheck />}
          {guide && <p><Link className="link" href={`/guides/${p.slug}`}>How to make it: {guide.title}</Link></p>}
          <p className="product-tools"><SaveButton slug={p.slug} /><CompareButton slug={p.slug} /><AskButton name={p.name} /></p>
          <ViewTracker slug={p.slug} />
          <div className="accordions">
            {details.map(([title, text]) => <details key={title}><summary>{title}</summary><p>{text}</p></details>)}
          </div>
        </div>
      </div>
      <Bundle slug={p.slug} />
      <Reviews slug={p.slug} />
      <section className="section">
        <h2>You may also like</h2>
        <ul className="grid">{related.map((r) => <ProductCard key={r.slug} product={r} />)}</ul>
      </section>
      <Picks />
    </Shell>
  );
}
