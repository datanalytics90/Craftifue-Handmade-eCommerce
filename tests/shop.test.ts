import { describe, it, expect } from 'vitest';
import { demoProducts } from '../lib/catalog';
import { applyListing, categories, parseListing, slugify } from '../lib/listing';
import { addLine, cartTotals, parseCart, setQty, MAX_QTY } from '../lib/cart';
import { validateCheckout } from '../lib/validate';

const q = (s: string) => parseListing(new URLSearchParams(s));

describe('listing', () => {
  it('searches name and category, case-insensitive, partial words', () => {
    expect(applyListing(demoProducts, q('q=MANDA')).length).toBeGreaterThan(1);
    expect(applyListing(demoProducts, q('q=zzzz'))).toEqual([]);
  });
  it('lists photographed products first by default', () => {
    const blank = { ...demoProducts[0], slug: 'no-photo-yet', bestseller: true, image: undefined };
    expect(applyListing([blank, ...demoProducts], q('')).at(-1)?.slug).toBe('no-photo-yet');
  });
  it('filters by category and price, and sorts by price', () => {
    const cat = categories(demoProducts)[0];
    expect(applyListing(demoProducts, q(`category=${slugify(cat)}`)).every((p) => p.category === cat)).toBe(true);
    const out = applyListing(demoProducts, q('max=200&sort=price-desc'));
    expect(out.every((p) => p.price <= 20000)).toBe(true);
    expect(out.map((p) => p.price)).toEqual([...out.map((p) => p.price)].sort((a, b) => b - a));
  });
  it('ignores junk query values', () => {
    expect(q('sort=nope&max=abc')).toEqual({ q: '', category: '', max: null, sort: 'featured' });
  });
});

describe('cart', () => {
  it('adds, merges, clamps and removes', () => {
    let c = addLine([], 'a', 2);
    c = addLine(c, 'a', 50);
    expect(c).toEqual([{ slug: 'a', qty: MAX_QTY }]);
    expect(setQty(c, 'a', 0)).toEqual([]);
  });
  it('survives corrupt storage', () => {
    expect(parseCart('not json')).toEqual([]);
    expect(parseCart('{"a":1}')).toEqual([]);
    expect(parseCart('[{"slug":"a","qty":-3},{"slug":"b","qty":2}]')).toEqual([{ slug: 'b', qty: 2 }]);
  });
  it('totals from catalogue prices only and drops unknown items', () => {
    const p = demoProducts[0];
    const t = cartTotals([{ slug: p.slug, qty: 2 }, { slug: 'gone', qty: 1 }], demoProducts);
    expect(t.subtotal).toBe(p.price * 2);
    expect(t.count).toBe(2);
    expect(t.lines).toHaveLength(1);
  });
});

describe('checkout validation', () => {
  const ok = { name: 'A B', email: 'a@b.co', phone: '9876543210', line1: '1 Road', city: 'Pune', state: 'MH', pin: '411001', consent: 'on' };
  it('accepts a valid form', () => expect(validateCheckout(ok)).toEqual({}));
  it('names every bad field', () => {
    expect(Object.keys(validateCheckout({ ...ok, email: 'x', phone: '123', pin: '01', consent: '' })).sort())
      .toEqual(['consent', 'email', 'phone', 'pin']);
  });
});
