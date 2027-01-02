import { describe, expect, it } from 'vitest';
import { orderPayload, parseParcel, statusFor, tokenOk } from '../lib/shiprocket';

const order = { id: 'o', number: 'CF2701-100000', email: 'a@b.co', status: 'CONFIRMED', paymentStatus: 'PENDING', paymentMethod: 'COD', accessToken: 't', trackingNumber: '', createdAt: new Date('2027-01-02T20:00:00Z'),
  shipping: { name: 'Asha', phone: '+91 98765 43210', line1: '1 Lake Road', line2: '', landmark: 'Park', city: 'Kolkata', state: 'West Bengal', pincode: '700001' },
  subtotal: 109800, discount: 10980, shippingFee: 7900, codFee: 3900, tax: 15000, taxInclusive: true, total: 110620 };
const item = { name: 'Kit', variantName: 'Standard', sku: 'K1', quantity: 1, price: 54900, hsn: '' };
const parcel = { weight: 0.5, length: 20, breadth: 15, height: 10 };
const collected = (p: ReturnType<typeof orderPayload>) => Math.round((p.sub_total - p.total_discount + p.shipping_charges + p.transaction_charges + p.giftwrap_charges) * 100);

describe('Shiprocket order', () => {
  const p = orderPayload(order, [item, item], 'Primary', parcel);
  it('asks the courier to collect exactly the order total', () => {
    expect(collected(p)).toBe(order.total);
    expect(collected(orderPayload({ ...order, taxInclusive: false, total: order.total + order.tax }, [item], 'Primary', parcel))).toBe(order.total + order.tax);
  });
  it('sends Indian date and time, a 10-digit phone and distinct SKUs', () => {
    expect([p.order_date, p.billing_phone, p.order_items.map((i) => i.sku)]).toEqual(['2027-01-03 01:30', '9876543210', ['K1', 'K1-2']]);
  });
  it('marks a paid order prepaid', () => {
    expect(p.payment_method).toBe('COD');
    expect(orderPayload({ ...order, paymentStatus: 'PAID' }, [item], 'Primary', parcel).payment_method).toBe('Prepaid');
  });
});

describe('courier updates', () => {
  it('maps only the statuses that should move an order', () => {
    expect(['Delivered', 'IN TRANSIT', 'picked_up', 'RTO INITIATED', 'RTO DELIVERED', 'PICKUP SCHEDULED'].map(statusFor)).toEqual(['DELIVERED', 'SHIPPED', 'SHIPPED', 'PROBLEM', 'PROBLEM', null]);
  });
  it('needs the exact webhook token', () => {
    expect([tokenOk('abc', 'abc'), tokenOk('abd', 'abc'), tokenOk('', 'abc'), tokenOk('abc', undefined)]).toEqual([true, false, false, false]);
  });
  it('refuses an impossible parcel', () => {
    const form = (weight: string) => { const f = new FormData(); for (const [k, v] of Object.entries({ weight, length: '20', breadth: '15', height: '10' })) f.set(k, v); return f; };
    expect([parseParcel(form('0.5'))?.weight, parseParcel(form('0')), parseParcel(form('x'))]).toEqual([0.5, null, null]);
  });
});
