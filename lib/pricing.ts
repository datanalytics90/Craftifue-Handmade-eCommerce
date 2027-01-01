import type { Settings } from './settings';

export type Item = { price: number; quantity: number; gstRate: number };
export type Coupon = { code: string; type: 'PERCENT' | 'FLAT' | 'FREE_SHIPPING'; value: number; minSubtotal: number; maxDiscount: number };
export type Totals = { subtotal: number; discount: number; shippingFee: number; codFee: number; tax: number; taxInclusive: boolean; total: number };

const rupees = (v: string) => Math.max(0, Math.round((Number(v) || 0) * 100));

/** All amounts are integer paise. `pinFee` overrides the standard shipping fee for a pincode. */
export function totals(items: Item[], s: Settings, method: 'RAZORPAY' | 'COD', coupon?: Coupon | null, pinFee?: number | null): Totals {
  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);
  const usable = coupon && subtotal >= coupon.minSubtotal ? coupon : null;
  let discount = 0;
  if (usable?.type === 'PERCENT') discount = Math.round((subtotal * usable.value) / 100);
  if (usable?.type === 'FLAT') discount = usable.value;
  if (usable && usable.maxDiscount > 0) discount = Math.min(discount, usable.maxDiscount);
  discount = Math.min(discount, subtotal);
  const freeAt = rupees(s.freeShippingAt);
  const free = usable?.type === 'FREE_SHIPPING' || (freeAt > 0 && subtotal - discount >= freeAt);
  const shippingFee = free ? 0 : pinFee ?? rupees(s.shippingFee);
  const codFee = method === 'COD' ? rupees(s.codFee) : 0;
  const taxInclusive = s.taxInclusive !== 'false';
  const share = subtotal ? (subtotal - discount) / subtotal : 0;
  const tax = items.reduce((n, i) => {
    const line = i.price * i.quantity * share;
    return n + Math.round(taxInclusive ? line - line / (1 + i.gstRate / 100) : (line * i.gstRate) / 100);
  }, 0);
  return { subtotal, discount, shippingFee, codFee, tax, taxInclusive, total: subtotal - discount + shippingFee + codFee + (taxInclusive ? 0 : tax) };
}

export const codAllowed = (s: Settings, total: number, pinAllows = true) =>
  s.codEnabled === 'true' && pinAllows && (rupees(s.codMaxOrder) === 0 || total <= rupees(s.codMaxOrder));
