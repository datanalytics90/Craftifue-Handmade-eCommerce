import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Product } from '@/lib/filter';
import { getCatalog } from '@/lib/store';
import { collectionProducts } from '@/lib/collections';
import { infoPages } from '@/lib/pages';
import { dbFaq, dbPage } from '@/lib/content-pages';
import { clip, faqData, page as seo } from '@/lib/seo';
import JsonLd from '../components/JsonLd';
import Prose from '../components/Prose';
import ListingPage from '../components/ListingPage';
import Shell from '../components/Shell';

const listings: Record<string, { title: string; items: (all: Product[]) => Product[] }> = {
  'all-products': { title: 'All products', items: (all) => all },
  bestsellers: { title: 'Bestsellers', items: (all) => all.filter((p) => p.bestseller) },
  'new-arrivals': { title: 'New arrivals', items: (all) => all.filter((p) => p.isNew) },
  'diy-kits': { title: 'DIY kits', items: (all) => collectionProducts(all, 'diy-kits') },
  'bases-and-blanks': { title: 'Bases and blanks', items: (all) => collectionProducts(all, 'bases-and-blanks') },
};

type Props = { params: Promise<{ page: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => [...Object.keys(listings), ...Object.keys(infoPages)].map((page) => ({ page }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { page } = await params;
  const title = (listings[page] ?? infoPages[page])?.title ?? 'Page';
  return seo(title, clip(infoPages[page]?.intro ?? `${title} from Craftifue: handmade pieces and DIY craft supplies.`), `/${page}`);
}

export default async function Page({ params }: Props) {
  const { page } = await params;
  const listing = listings[page];
  if (listing) return <ListingPage title={listing.title} items={listing.items(await getCatalog())} crumbs={[['Shop', '/shop'], [listing.title]]} />;
  const info = infoPages[page];
  if (!info) notFound();
  const saved = await dbPage(page);
  const faq = page === 'faq' ? await dbFaq() : [];
  if (saved || faq.length) return (
    <Shell crumbs={[[saved?.title ?? info.title]]}>
      <div className="page-head"><h1>{saved?.title ?? info.title}</h1></div>
      <div className="section tight prose">
        {!saved && <JsonLd data={faqData(faq)} />}
        {saved ? <Prose body={saved.body} /> : <div className="accordions">{faq.map((f) => <details key={f.q} name="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>}
        <Link className="pill pill-ink" href="/shop">Browse the shop</Link>
      </div>
    </Shell>
  );
  return (
    <Shell crumbs={[[info.title]]}>
      <div className="page-head"><h1>{info.title}</h1><p>{info.intro}</p></div>
      <div className="section tight prose">
        {info.image && <img className="banner" src={info.image} alt="" />}
        {info.blocks?.map((b) => <section key={b.heading} className="info-block"><h2>{b.heading}</h2><p>{b.text}</p></section>)}
        {info.faq && <JsonLd data={faqData(info.faq)} />}
        {info.faq && <div className="accordions">{info.faq.map((f) => <details key={f.q} name="faq"><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>}
        {info.pending && <div className="notice"><b>To be confirmed</b><ul>{info.pending.map((t) => <li key={t}>{t}</li>)}</ul></div>}
        <Link className="pill pill-ink" href="/shop">Browse the shop</Link>
      </div>
    </Shell>
  );
}
