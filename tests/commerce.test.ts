import { describe, it, expect } from 'vitest';
import { formatINR, discountPercent } from '../lib/money';
import { filterProducts, type Product } from '../lib/filter';

const p = (o: Partial<Product>): Product => ({
  name: 'x', slug: 'x', category: 'c', group: 'g', price: 100, mrp: 200,
  bestseller: false, isNew: false, ...o,
});

describe('money', () => {
  it('formats paise as rupees with Indian grouping', () => {
    expect(formatINR(19900)).toBe('₹199');
    expect(formatINR(12345650)).toBe('₹1,23,456.50');
  });
  it('rounds the discount and hides it when there is none', () => {
    expect(discountPercent(19900, 29900)).toBe(33);
    expect(discountPercent(100, 100)).toBeNull();
    expect(discountPercent(100, 0)).toBeNull();
    expect(discountPercent(100, undefined)).toBeNull();
    expect(discountPercent(999, 1000)).toBeNull();
  });
});

describe('filterProducts', () => {
  const list = [p({ slug: 'a', bestseller: true }), p({ slug: 'b', isNew: true }), p({ slug: 'c', group: 'DIY Kits' })];
  const slugs = (c: Parameters<typeof filterProducts>[1]) => filterProducts(list, c).map((x) => x.slug);
  it('filters by chip', () => {
    expect(slugs('all')).toEqual(['a', 'b', 'c']);
    expect(slugs('bestsellers')).toEqual(['a']);
    expect(slugs('new')).toEqual(['b']);
    expect(slugs('kits')).toEqual(['c']);
  });
  it('returns an empty list when nothing matches', () => {
    expect(filterProducts([], 'new')).toEqual([]);
  });
});
