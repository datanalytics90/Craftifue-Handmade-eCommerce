export function formatINR(paise: number): string {
  const digits = paise % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency', currency: 'INR',
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(paise / 100);
}

/** Whole-number discount, or null when there is nothing worth showing. */
export function discountPercent(price: number, mrp?: number): number | null {
  if (!mrp || mrp <= price) return null;
  return Math.round(((mrp - price) / mrp) * 100) || null;
}
