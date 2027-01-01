import type { Product } from './filter';

export type Line = { slug: string; qty: number };
export const MAX_QTY = 10;

export function setQty(cart: Line[], slug: string, qty: number): Line[] {
  const n = Math.min(Math.floor(qty), MAX_QTY);
  if (n < 1) return cart.filter((l) => l.slug !== slug);
  return cart.some((l) => l.slug === slug)
    ? cart.map((l) => (l.slug === slug ? { slug, qty: n } : l))
    : [...cart, { slug, qty: n }];
}

export const addLine = (cart: Line[], slug: string, qty: number) =>
  setQty(cart, slug, (cart.find((l) => l.slug === slug)?.qty ?? 0) + qty);

export function parseCart(raw: string | null): Line[] {
  try {
    const data: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(data)) return [];
    return data.reduce<Line[]>(
      (cart, l) => (typeof l?.slug === 'string' && Number.isInteger(l.qty) && l.qty > 0 ? addLine(cart, l.slug, l.qty) : cart), []);
  } catch {
    return [];
  }
}

/** Prices always come from the catalogue, never from what is stored in the browser. */
export function cartTotals(cart: Line[], catalogue: Product[]) {
  const lines = cart.flatMap((l) => {
    const product = catalogue.find((p) => p.slug === l.slug);
    return product ? [{ product, qty: l.qty, total: product.price * l.qty }] : [];
  });
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.total, 0),
  };
}
