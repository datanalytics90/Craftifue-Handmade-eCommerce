import { describe, expect, it } from 'vitest';
import { budgetOf, find, type Item } from '../lib/finder';
import { bundle, recommend } from '../lib/recommend';
import { pointsFor, tierFor } from '../lib/loyalty';
import { SETTING_DEFAULTS, type Settings } from '../lib/settings';
import { waNumber } from '../lib/whatsapp';
import { ratio } from '../lib/metrics';
import { KEY } from '../lib/media';
import type { Product } from '../lib/filter';

const item = (slug: string, price: number, extra: Partial<Item> = {}): Item => ({ slug, name: slug.replace(/-/g, ' '), category: 'Kits', group: 'DIY Kits', price, stock: 5, text: '', bestseller: false, ...extra });
const items = [item('mandala-kit', 84900), item('resin-coaster', 49900, { bestseller: true }), item('sold-out-mandala', 10000, { stock: 0 })];

describe('free finder', () => {
  it('reads a budget in paise', () => {
    expect(budgetOf('gift under ₹1,500')).toBe(150000);
    expect(budgetOf('within Rs. 800 please')).toBe(80000);
    expect(budgetOf('a blue coaster')).toBeNull();
  });
  it('stays within budget and skips sold-out items', () => {
    expect(find('mandala under 900', items).map((p) => p.slug)).toEqual(['mandala-kit']);
  });
  it('returns nothing rather than guessing', () => {
    expect(find('electric guitar', items)).toEqual([]);
    expect(find('gift under 100', items)).toEqual([]);
  });
});

const product = (slug: string, group: string, category: string, extra: Partial<Product> = {}): Product => ({ slug, name: slug, group, category, price: 100, bestseller: false, isNew: false, stock: 3, ...extra });
const all = [product('a', 'Kits', 'Mandala', { pairsWith: 'c' }), product('b', 'Kits', 'Resin'), product('c', 'Decor', 'Wall'), product('d', 'Decor', 'Wall'), product('e', 'Kits', 'Mandala', { stock: 0 })];

describe('recommendations', () => {
  it('follows what was saved and never shows sold-out or bought items', () => {
    expect(recommend(all, { viewed: [], saved: ['c'], bought: ['d'], likes: [] }).map((p) => p.slug)).toEqual(['c']);
  });
  it('is empty without any signal', () => expect(recommend(all, { viewed: [], saved: [], bought: [], likes: [] })).toEqual([]));
  it('bundles the chosen companion first', () => expect(bundle(all, 'a').map((p) => p.slug)).toEqual(['c', 'b']));
});

describe('rewards and helpers', () => {
  const s = SETTING_DEFAULTS as unknown as Settings;
  it('sets tiers at the PDF thresholds', () => {
    expect([1999, 2000, 5999, 6000].map((n) => tierFor(n, s))).toEqual(['Silver', 'Gold', 'Gold', 'Platinum']);
  });
  it('gives the tier bonus and never negative points', () => {
    expect(pointsFor(100000, 'Silver', s)).toBe(50);
    expect(pointsFor(100000, 'Platinum', s)).toBe(60);
    expect(pointsFor(-5, 'Gold', s)).toBe(0);
  });
  it('formats Indian WhatsApp numbers', () => expect([waNumber('98765 43210'), waNumber('+919876543210')]).toEqual(['919876543210', '919876543210']));
  it('has no ratio without data', () => expect([ratio(1, 0), ratio(1, 3)]).toEqual([null, 33.3]));
  it('serves only known media folders', () => {
    expect(KEY.test('reviews/123e4567-e89b-12d3-a456-426614174000.mp4')).toBe(true);
    expect(KEY.test('products/123e4567-e89b-12d3-a456-426614174000.mp4')).toBe(false);
    expect(KEY.test('secrets/x.png')).toBe(false);
  });
});
