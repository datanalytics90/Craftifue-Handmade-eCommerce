import { describe, expect, it } from 'vitest';
import { indianMobile } from '../lib/twilio';

describe('mobile numbers for SMS', () => {
  it('accepts the usual Indian forms as one value', () => {
    for (const n of ['9876543210', '+91 98765 43210', '919876543210', '098765-43210']) expect(indianMobile(n)).toBe('+919876543210');
  });
  it('refuses other countries, short numbers and text', () => {
    for (const n of ['+14155550123', '12345', '5876543210', '98765432101', 'abc']) expect(indianMobile(n)).toBe('');
  });
});
