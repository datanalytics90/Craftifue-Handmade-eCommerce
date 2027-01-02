import { describe, expect, it } from 'vitest';
import { ecommerce, purchase } from '../lib/ga';

const line = { slug: 'kit', name: 'Kit', price: 54900, quantity: 2, variantName: 'Standard' };

describe('analytics events', () => {
  it('sends rupees and totals the items', () => {
    expect(ecommerce([line])).toEqual({ currency: 'INR', value: 1098, items: [{ item_id: 'kit', item_name: 'Kit', price: 549, quantity: 2 }] });
  });
  it('reports a sale without delivery fees in its value, and with no buyer details', () => {
    const sale = purchase('CF1-1', { lines: [line], total: 114800, shippingFee: 5000, codFee: 0, tax: 11764, couponCode: 'X' });
    expect(sale).toMatchObject({ transaction_id: 'CF1-1', value: 1098, shipping: 50, tax: 117.64, coupon: 'X' });
    expect(JSON.stringify(sale)).not.toMatch(/email|phone|token/);
  });
});
