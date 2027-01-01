import { notFound } from 'next/navigation';
import { getCatalog } from '@/lib/store';
import { categories, slugify } from '@/lib/listing';
import ListingPage from '../../components/ListingPage';

export const generateStaticParams = async () => categories(await getCatalog()).map((c) => ({ slug: slugify(c) }));

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const items = (await getCatalog()).filter((p) => slugify(p.category) === slug);
  if (!items.length) notFound();
  return <ListingPage title={items[0].category} items={items} crumbs={[['Shop', '/shop'], [items[0].category]]} />;
}
