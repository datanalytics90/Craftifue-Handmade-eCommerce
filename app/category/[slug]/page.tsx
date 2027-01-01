import { notFound } from 'next/navigation';
import { demoProducts } from '@/lib/catalog';
import { categories, slugify } from '@/lib/listing';
import ListingPage from '../../components/ListingPage';

export const dynamicParams = false;
export const generateStaticParams = () => categories(demoProducts).map((c) => ({ slug: slugify(c) }));

export default async function Category({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const items = demoProducts.filter((p) => slugify(p.category) === slug);
  if (!items.length) notFound();
  return <ListingPage title={items[0].category} items={items} crumbs={[['Shop', '/shop'], [items[0].category]]} />;
}
