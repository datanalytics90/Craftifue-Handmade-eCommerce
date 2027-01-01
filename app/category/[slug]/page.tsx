import { notFound } from 'next/navigation';
import { getCatalog } from '@/lib/store';
import { categories, slugify } from '@/lib/listing';
import { page } from '@/lib/seo';
import ListingPage from '../../components/ListingPage';

export const generateStaticParams = async () => categories(await getCatalog()).map((c) => ({ slug: slugify(c) }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = (await getCatalog()).find((p) => slugify(p.category) === slug)?.category;
  return name ? page(name, `Shop ${name} at Craftifue, handmade pieces and DIY craft supplies.`, `/category/${slug}`) : {};
}

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const items = (await getCatalog()).filter((p) => slugify(p.category) === slug);
  if (!items.length) notFound();
  return <ListingPage title={items[0].category} items={items} crumbs={[['Shop', '/shop'], [items[0].category]]} />;
}
