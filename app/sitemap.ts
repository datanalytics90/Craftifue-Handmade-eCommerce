import type { MetadataRoute } from 'next';
import { collections } from '@/lib/collections';
import { categories, slugify } from '@/lib/listing';
import { siteUrl } from '@/lib/mail';
import { infoPages } from '@/lib/pages';
import { getCatalog } from '@/lib/store';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getCatalog();
  const paths = ['/', '/shop', '/collections', '/custom-orders', '/contact', '/track-an-order',
    '/all-products', '/bestsellers', '/new-arrivals', '/diy-kits', '/bases-and-blanks',
    ...Object.keys(infoPages).map((p) => `/${p}`),
    ...collections.map((c) => `/collections/${c.slug}`),
    ...categories(products).map((c) => `/category/${slugify(c)}`),
    ...products.map((p) => `/product/${p.slug}`)];
  return [...new Set(paths)].map((path) => ({ url: `${siteUrl()}${path}` }));
}
