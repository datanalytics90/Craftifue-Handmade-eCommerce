import type { Product } from './filter';
import { NO_PHOTO, productPhoto } from './photos';

export const sorts = [
  { id: 'featured', label: 'Featured' },
  { id: 'newest', label: 'Newest' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
] as const;
export type Sort = (typeof sorts)[number]['id'];
export type Listing = { q: string; category: string; max: number | null; sort: Sort };

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const categories = (list: Product[]) => [...new Set(list.map((p) => p.category))].sort();

export function parseListing(params: { get(name: string): string | null }): Listing {
  const max = Number(params.get('max'));
  const sort = params.get('sort');
  return {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    max: Number.isFinite(max) && max > 0 ? max : null,
    sort: sorts.some((s) => s.id === sort) ? (sort as Sort) : 'featured',
  };
}

export function applyListing(list: Product[], { q, category, max, sort }: Listing): Product[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = list.filter((p) => {
    const text = `${p.name} ${p.category} ${p.group}`.toLowerCase();
    return words.every((w) => text.includes(w))
      && (!category || slugify(p.category) === category)
      && (max === null || p.price <= max * 100);
  });
  if (sort === 'price-asc') out.sort((a, b) => a.price - b.price);
  if (sort === 'price-desc') out.sort((a, b) => b.price - a.price);
  if (sort === 'newest') out.sort((a, b) => Number(b.isNew) - Number(a.isNew));
  // Items still waiting for a photo go to the end of the default view.
  const pictured = (p: Product) => Number(productPhoto(p) !== NO_PHOTO);
  if (sort === 'featured') out.sort((a, b) => pictured(b) - pictured(a) || Number(b.bestseller) - Number(a.bestseller));
  return out;
}

/** Autocomplete: names that start with the query rank first. */
export function suggest(list: Product[], q: string, limit = 6): Product[] {
  const text = q.trim().toLowerCase();
  if (!text) return [];
  const rank = (p: Product) => (p.name.toLowerCase().startsWith(text) ? 0 : p.name.toLowerCase().includes(text) ? 1 : 2);
  return applyListing(list, { q: text, category: '', max: null, sort: 'featured' }).sort((a, b) => rank(a) - rank(b)).slice(0, limit);
}
