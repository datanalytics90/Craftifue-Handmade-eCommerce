import { describe, it, expect } from 'vitest';
import { imageOk, paise, parseProduct, whole } from '../lib/admin';
import { demoProducts } from '../lib/catalog';
import { suggest } from '../lib/listing';

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.append(k, v);
  return f;
};
const valid = { name: 'Tray', categoryId: 'c1', variantId: '', variantName: 'Standard', price: '450', mrp: '', stock: '7' };

describe('admin input', () => {
  it('converts rupees to paise and rejects junk', () => {
    expect(paise('449.5')).toBe(44950);
    expect([paise('-1'), paise('1e3'), paise(''), whole('2.5')]).toEqual([null, null, null, null]);
  });
  it('accepts a valid product and defaults MRP to price', () => {
    expect(parseProduct(form(valid)).data?.variants[0]).toMatchObject({ price: 45000, mrp: 45000, stock: 7 });
  });
  it('rejects MRP below price and unsafe image addresses', () => {
    expect(parseProduct(form({ ...valid, mrp: '100' })).error).toMatch(/MRP/);
    expect(imageOk('javascript:alert(1)')).toBe(false);
  });
});

describe('suggest', () => {
  it('ranks names that start with the query first and handles empty input', () => {
    expect(suggest(demoProducts, '  ')).toEqual([]);
    expect(suggest(demoProducts, 'mandala')[0].name).toMatch(/^Mandala/);
    expect(suggest(demoProducts, 'a', 3)).toHaveLength(3);
  });
});
