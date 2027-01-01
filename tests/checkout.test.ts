import { createHmac } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { cartTotals, parseCart, setQty } from '../lib/cart';
import { codAllowed, totals, type Coupon } from '../lib/pricing';
import { paymentSignatureOk, webhookSignatureOk } from '../lib/razorpay';
import type { Settings } from '../lib/settings';

const s = { shippingFee: '79', freeShippingAt: '999', codFee: '39', codEnabled: 'true', codMaxOrder: '5000', taxInclusive: 'true' } as Settings;
const item = (price: number, quantity = 1) => [{ price, quantity, gstRate: 18 }];
const ten: Coupon = { code: 'WELCOME10', type: 'PERCENT', value: 10, minSubtotal: 49900, maxDiscount: 15000 };

describe('totals (paise)', () => {
  it('adds shipping and the COD fee', () => {
    expect(totals(item(19900), s, 'COD')).toMatchObject({ subtotal: 19900, shippingFee: 7900, codFee: 3900, total: 31700 });
  });
  it('ships free from the threshold, after discount', () => {
    expect(totals(item(99900), s, 'RAZORPAY').shippingFee).toBe(0);
    expect(totals(item(99900), s, 'RAZORPAY', ten).shippingFee).toBe(7900);
  });
  it('respects the coupon minimum and cap', () => {
    expect(totals(item(19900), s, 'RAZORPAY', ten).discount).toBe(0);
    expect(totals(item(200000), s, 'RAZORPAY', ten).discount).toBe(15000);
  });
  it('reads GST out of inclusive prices', () => expect(totals(item(11800), s, 'RAZORPAY').tax).toBe(1800));
  it('limits cash on delivery', () => {
    expect(codAllowed(s, 500000)).toBe(true);
    expect(codAllowed(s, 500001)).toBe(false);
  });
});

describe('cart options', () => {
  it('keeps options apart and keeps the note', () => {
    const cart = setQty(setQty([], 'a', 1, 'v1', 'Asha'), 'a', 2, 'v2');
    expect(cart).toHaveLength(2);
    expect(parseCart(JSON.stringify(cart))[0]).toEqual({ slug: 'a', qty: 1, v: 'v1', note: 'Asha' });
    const p = { name: 'A', slug: 'a', category: '', group: '', price: 100, bestseller: false, isNew: false, variants: [{ id: 'v1', name: 'S', price: 100, stock: 1 }, { id: 'v2', name: 'L', price: 300, stock: 1 }] };
    expect(cartTotals(cart, [p]).subtotal).toBe(700);
  });
});

describe('Razorpay signatures', () => {
  const sign = (data: string, key: string) => createHmac('sha256', key).update(data).digest('hex');
  it('accepts only a correct signature', () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_x';
    process.env.RAZORPAY_KEY_SECRET = 'secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'hook';
    expect(paymentSignatureOk('o', 'p', sign('o|p', 'secret'))).toBe(true);
    expect(paymentSignatureOk('o', 'p', sign('o|q', 'secret'))).toBe(false);
    expect(webhookSignatureOk('{}', sign('{}', 'hook'))).toBe(true);
    expect(webhookSignatureOk('{}', '')).toBe(false);
  });
});
