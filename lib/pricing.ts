import type { Settings } from './settings';

export type Item = { price: number; quantity: number; gstRate: number };
export type Coupon = { code: string; type: 'PERCENT' | 'FLAT' | 'FREE_SHIPPING'; value: number; minSubtotal: number; maxDiscount: number };
/** An automatic benefit at checkout: a percentage off goods and, optionally, free shipping. `label` is shown to the shopper. */
export type Perks = { label: string; percent: number; freeShipping: boolean };
export type Totals = { subtotal: number; discount: number; memberDiscount: number; shippingFee: number; codFee: number; tax: number; taxInclusive: boolean; total: number };

const rupees = (v: string) => Math.max(0, Math.round((Number(v) || 0) * 100));

/** All amounts are integer paise. `pinFee` overrides the standard shipping fee for a pincode. */
export function totals(items: Item[], s: Settings, method: 'RAZORPAY' | 'COD', coupon?: Coupon | null, pinFee?: number | null, perks?: Perks | null): Totals {
  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);
  const usable = coupon && subtotal >= coupon.minSubtotal ? coupon : null;
  let discount = 0;
  if (usable?.type === 'PERCENT') discount = Math.round((subtotal * usable.value) / 100);
  if (usable?.type === 'FLAT') discount = usable.value;
  if (usable && usable.maxDiscount > 0) discount = Math.min(discount, usable.maxDiscount);
  discount = Math.min(discount, subtotal);
  const freeAt = rupees(s.freeShippingAt);
  // The free-shipping threshold looks at the coupon only, so a member discount never costs a member free shipping.
  const free = usable?.type === 'FREE_SHIPPING' || !!perks?.freeShipping || (freeAt > 0 && subtotal - discount >= freeAt);
  const memberDiscount = Math.round(((subtotal - discount) * Math.min(Math.max(perks?.percent ?? 0, 0), 90)) / 100);
  discount += memberDiscount;
  const shippingFee = free ? 0 : pinFee ?? rupees(s.shippingFee);
  const codFee = method === 'COD' ? rupees(s.codFee) : 0;
  const taxInclusive = s.taxInclusive !== 'false';
  const share = subtotal ? (subtotal - discount) / subtotal : 0;
  const tax = items.reduce((n, i) => {
    const line = i.price * i.quantity * share;
    return n + Math.round(taxInclusive ? line - line / (1 + i.gstRate / 100) : (line * i.gstRate) / 100);
  }, 0);
  return { subtotal, discount, memberDiscount, shippingFee, codFee, tax, taxInclusive, total: subtotal - discount + shippingFee + codFee + (taxInclusive ? 0 : tax) };
}

export const codAllowed = (s: Settings, total: number, pinAllows = true) =>
  s.codEnabled === 'true' && pinAllows && (rupees(s.codMaxOrder) === 0 || total <= rupees(s.codMaxOrder));
