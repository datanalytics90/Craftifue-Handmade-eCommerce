import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { perksFor } from '../lib/loyalty';
import { totals } from '../lib/pricing';
import { SETTING_DEFAULTS, type Settings } from '../lib/settings';
import { describeOrder, redact, trackingRequest } from '../lib/tracking';
import { incoming, signatureOk, wantsPerson } from '../lib/whatsapp-support';

const s = { ...SETTING_DEFAULTS, shippingFee: '79', freeShippingAt: '999', codFee: '39', taxInclusive: 'true' } as unknown as Settings;
const user = (text: string) => ({ role: 'user', text });

describe('tier benefits', () => {
  it('gives nothing until the owner sets them', () => {
    expect(['Silver', 'Gold', 'Platinum'].map((t) => perksFor(t as 'Gold', s))).toEqual([null, null, null]);
  });
  it('reads each tier from settings', () => {
    const set = { ...s, goldDiscount: '10', platinumDiscount: '15', platinumFreeShipping: 'true' };
    expect(perksFor('Gold', set)).toEqual({ tier: 'Gold', percent: 10, freeShipping: false });
    expect(perksFor('Platinum', set)).toEqual({ tier: 'Platinum', percent: 15, freeShipping: true });
  });
  it('takes the percentage after the coupon and can ship free', () => {
    const t = totals([{ price: 50000, quantity: 1, gstRate: 18 }], s, 'RAZORPAY', { code: 'X', type: 'FLAT', value: 10000, minSubtotal: 0, maxDiscount: 0 }, null, { tier: 'Platinum', percent: 15, freeShipping: true });
    expect(t).toMatchObject({ subtotal: 50000, discount: 16000, memberDiscount: 6000, shippingFee: 0, total: 34000 });
  });
  it('does not take free shipping away from a member who reached the threshold', () => {
    expect(totals([{ price: 100000, quantity: 1, gstRate: 18 }], s, 'RAZORPAY', null, null, { tier: 'Gold', percent: 10, freeShipping: false }))
      .toMatchObject({ memberDiscount: 10000, shippingFee: 0, total: 90000 });
  });
});

describe('order tracking in the assistant', () => {
  it('ignores ordinary shopping questions', () => {
    for (const q of ['gift under ₹500', 'where do I order resin?', 'how long does delivery take']) expect(trackingRequest([user(q)])).toBeNull();
  });
  it('asks for the missing details, then picks them up from a follow-up', () => {
    expect(trackingRequest([user('Where is my order?')])).toEqual({ number: undefined, email: undefined });
    expect(trackingRequest([user('track my order'), { role: 'assistant', text: 'Please send…' }, user('cf2701-123456 Me@Example.com')]))
      .toEqual({ number: 'CF2701-123456', email: 'me@example.com' });
  });
  it('hides emails and shows courier details only once shipped', () => {
    expect(redact('it is a@b.co thanks')).toBe('it is [email] thanks');
    const o = { number: 'CF2701-123456', status: 'SHIPPED', courier: 'Delhivery', trackingNumber: 'D1', accessToken: 't' };
    expect(describeOrder(o)).toBe('Order CF2701-123456 is on its way. Delhivery tracking number: D1.');
    expect(describeOrder({ ...o, status: 'PACKED' })).toBe('Order CF2701-123456 is packed.');
  });
});

describe('WhatsApp support', () => {
  it('accepts only a correctly signed delivery', () => {
    const body = '{"a":1}', sig = `sha256=${createHmac('sha256', 'secret').update(body).digest('hex')}`;
    expect(signatureOk(body, sig, 'secret')).toBe(true);
    expect(signatureOk(body, sig, 'other')).toBe(false);
    expect(signatureOk(`${body} `, sig, 'secret')).toBe(false);
    expect(signatureOk(body, sig, undefined)).toBe(false);
  });
  it('reads messages for this number only and marks non-text ones', () => {
    const payload = (phone: string) => ({ entry: [{ changes: [{ value: { metadata: { phone_number_id: phone }, messages: [
      { id: 'm1', from: '919876543210', type: 'text', text: { body: 'hi' } }, { id: 'm2', from: '919876543210', type: 'audio' }] } }] }] });
    expect(incoming(payload('1'), '1')).toEqual([{ id: 'm1', from: '919876543210', text: 'hi' }, { id: 'm2', from: '919876543210', text: null }]);
    expect(incoming(payload('2'), '1')).toEqual([]);
    expect(incoming({ entry: [{ changes: [{ value: { statuses: [{}] } }] }] }, '1')).toEqual([]);
  });
  it('hands complaints to a person', () => {
    expect([wantsPerson('my parcel arrived damaged'), wantsPerson('do you have mandala kits?')]).toEqual([true, false]);
  });
});
