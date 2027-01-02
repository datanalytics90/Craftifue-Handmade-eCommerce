import type { MetadataRoute } from 'next';
import { collections } from '@/lib/collections';
import { categories, slugify } from '@/lib/listing';
import { siteUrl } from '@/lib/mail';
import { infoPages } from '@/lib/pages';
import { gallery, guides, workshops } from '@/lib/extras';
import { productPhoto } from '@/lib/photos';
import { TWINS } from '@/lib/seo';
import { getCatalog } from '@/lib/store';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getCatalog();
  const [photos, classes, how] = await Promise.all([gallery(), workshops(), guides()]);
  const paths = ['/', '/shop', '/collections', '/custom-orders', '/contact',
    '/all-products', '/bestsellers', '/new-arrivals', '/diy-kits', '/bases-and-blanks',
    ...Object.keys(infoPages).map((p) => `/${p}`),
    ...collections.filter((c) => !TWINS.includes(c.slug)).map((c) => `/collections/${c.slug}`),
    ...categories(products).map((c) => `/category/${slugify(c)}`),
    ...products.map((p) => `/product/${p.slug}`),
    ...(photos.length ? ['/gallery'] : []), ...(classes.length ? ['/workshops'] : []), ...how.map((g) => `/guides/${g.slug}`)];
  const pictures = new Map(products.map((p) => [`/product/${p.slug}`, new URL(productPhoto(p), siteUrl()).href]));
  return [...new Set(paths)].map((path) => ({ url: `${siteUrl()}${path}`, ...(pictures.has(path) ? { images: [pictures.get(path)!] } : {}) }));
}
