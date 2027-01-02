import { notFound } from 'next/navigation';
import { collectionProducts, collections } from '@/lib/collections';
import { getCatalog } from '@/lib/store';
import { collectionPath, page } from '@/lib/seo';
import ListingPage from '../../components/ListingPage';

export const dynamicParams = false;
export const generateStaticParams = () => collections.map((c) => ({ slug: c.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = collections.find((x) => x.slug === slug);
  return c ? page(c.title, c.text, collectionPath(slug)) : {};
}

export default async function Collection({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = collections.find((x) => x.slug === slug);
  if (!c) notFound();
  return <ListingPage title={c.title} text={c.text} items={collectionProducts(await getCatalog(), slug)} crumbs={[['Collections', '/collections'], [c.title]]} />;
}
