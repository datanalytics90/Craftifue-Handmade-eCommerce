import { describe, expect, it } from 'vitest';
import { parseCsv, planPincodes, planStock, readRecords, toRecords } from '../lib/import';
import { period } from '../lib/reports';
import { bySlug } from '../lib/offers';
import { totals } from '../lib/pricing';
import type { Settings } from '../lib/settings';
import { toCsv, toPdf, toXlsx } from '../lib/report-files';
import { orderMessage } from '../lib/whatsapp';

const columns = [{ key: 'sku', label: 'SKU' }, { key: 'product', label: 'Product' }, { key: 'price', label: 'Price', money: true }, { key: 'stock', label: 'Stock' }];
const rows = [{ sku: 'A1', product: 'Diya, "gold" ₹ set', price: 549.5, stock: 3 }, { sku: 'A2', product: '=HYPERLINK("x")', price: 10, stock: 0 }];

describe('report files', () => {
  it('writes CSV that reads back, with formulas disarmed', () => {
    const csv = toCsv(columns, rows);
    expect(csv).toContain(`'=HYPERLINK`);
    expect(toRecords(parseCsv(csv))[0]).toEqual({ sku: 'A1', product: 'Diya, "gold" ₹ set', price: '549.5', stock: '3' });
  });
  it('writes Excel that reads back', async () => {
    const back = await readRecords('x.xlsx', await toXlsx(columns, rows));
    expect(back.map((r) => [r.sku, r.price, r.stock])).toEqual([['A1', '549.5', '3'], ['A2', '10', '0']]);
  });
  it('writes a PDF, including characters its fonts lack and many pages', async () => {
    const pdf = await toPdf('Stock', 'test', columns, Array.from({ length: 120 }, () => ({ ...rows[0]!, product: 'আলপনা ₹' })));
    expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe('%PDF-');
  });
  it('defaults to the last 30 days in India and puts dates in order', () => {
    const now = new Date('2027-01-02T20:00:00Z');
    expect(period(undefined, undefined, now)).toEqual(['2026-12-05', '2027-01-03']);
    expect(period('2027-01-05', '2027-01-01', now)).toEqual(['2027-01-01', '2027-01-05']);
    expect(period('2027-02-31', 'x', now)).toEqual(['2026-12-05', '2027-01-03']);
  });
});

describe('import checks', () => {
  const existing = [{ sku: 'A1', variantId: 'v1', productId: 'p1', price: 50000, mrp: 60000, stock: 2 }];
  const categories = [{ id: 'c1', name: 'DIY Kits' }];
  it('updates by SKU, adds new products hidden, and counts unchanged rows', () => {
    const plan = planStock([{ sku: 'a1', price: '550', stock: '9' }, { sku: '', product: 'New Kit', category: 'diy kits', price: '₹1,299', option: 'Small' }, { sku: '', product: 'New Kit', category: 'DIY Kits', price: '1500', option: 'Large' }], existing, categories, ['Old']);
    expect(plan.errors).toEqual([]);
    expect(plan.updates[0]).toMatchObject({ price: 55000, mrp: 60000, stock: 9 });
    expect(plan.creates).toHaveLength(1);
    expect(plan.creates[0]).toMatchObject({ active: false, variants: [{ name: 'Small', price: 129900 }, { name: 'Large', price: 150000 }] });
    expect(planStock([{ sku: 'A1' }], existing, categories, []).unchanged).toBe(1);
  });
  it('rejects unknown SKUs, duplicate names, bad numbers and unknown categories', () => {
    const plan = planStock([{ sku: 'ZZ' }, { sku: 'A1', price: '700' , mrp: '600' }, { sku: '', product: 'Old', category: 'DIY Kits', price: '5' }, { sku: '', product: 'X', category: 'None', price: '5' }], existing, categories, ['Old']);
    expect(plan.errors).toHaveLength(4);
    expect(plan.updates).toHaveLength(0);
  });
  it('checks pincode rows', () => {
    const { rules, errors } = planPincodes([{ prefix: '700', cod: 'no', fee: '49' }, { prefix: 'abc' }, { prefix: '700' }]);
    expect(rules).toEqual([{ prefix: '700', label: '', serviceable: true, cod: false, fee: 4900 }]);
    expect(errors).toHaveLength(2);
  });
  it('refuses file types it cannot read', async () => {
    await expect(readRecords('a.pdf', Buffer.from(''))).rejects.toThrow('Use a .csv');
    expect(await readRecords('a.json', Buffer.from('[{"SKU":"A1","Stock":4}]'))).toEqual([{ sku: 'A1', stock: '4' }]);
  });
});

describe('product coupons', () => {
  const items = [{ slug: 'diya', price: 10000, quantity: 2, gstRate: 0 }, { slug: 'kit', price: 50000, quantity: 1, gstRate: 0 }];
  const settings = { shippingFee: '50', freeShippingAt: '0', codFee: '0', taxInclusive: 'true' } as Settings;
  const coupon = { code: 'D10', type: 'PERCENT' as const, value: 10, minSubtotal: 0, maxDiscount: 0, products: 'diya' };
  it('discounts only the chosen products', () => {
    expect(totals(items, settings, 'RAZORPAY', coupon).discount).toBe(2000);
    expect(totals(items, settings, 'RAZORPAY', { ...coupon, type: 'FLAT', value: 90000 }).discount).toBe(20000);
    expect(totals(items, settings, 'RAZORPAY', { ...coupon, products: '' }).discount).toBe(7000);
  });
  it('does nothing when none of them is in the cart', () => {
    expect(totals(items, settings, 'RAZORPAY', { ...coupon, type: 'FREE_SHIPPING', products: 'other' }).shippingFee).toBe(5000);
  });
  it('labels the badge, one offer per product', () => {
    const map = bySlug([{ ...coupon, ends: null }, { code: 'F', type: 'FLAT', value: 5000, minSubtotal: 99900, products: 'diya,kit', ends: null }]);
    expect(map.get('diya')?.label).toBe('10% off with D10');
    expect(map.get('kit')?.label).toBe('₹50 off with F on ₹999+');
  });
});

describe('order message', () => {
  const o = { number: 'CF-1', status: 'SHIPPED', total: 10000, accessToken: 't', name: 'Asha' };
  it('fills the owner’s wording and keeps a default', () => {
    expect(orderMessage(o, 'Hi {name}: {number} {status} {unknown}')).toBe('Hi Asha: CF-1 has been dispatched {unknown}');
    expect(orderMessage(o, '')).toContain('your Craftifue order CF-1');
  });
});
