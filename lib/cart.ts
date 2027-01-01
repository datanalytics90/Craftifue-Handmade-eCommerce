import type { Product } from './filter';

export type Line = { slug: string; qty: number; v?: string; note?: string };
export const MAX_QTY = 10;

export const lineKey = (l: { slug: string; v?: string }) => `${l.slug}|${l.v ?? ''}`;

export function setQty(cart: Line[], slug: string, qty: number, v?: string, note?: string): Line[] {
  const key = lineKey({ slug, v });
  const n = Math.min(Math.floor(qty), MAX_QTY);
  if (n < 1) return cart.filter((l) => lineKey(l) !== key);
  const old = cart.find((l) => lineKey(l) === key);
  const line: Line = { slug, qty: n, ...(v && { v }), ...((note ?? old?.note) && { note: note ?? old?.note }) };
  return old ? cart.map((l) => (l === old ? line : l)) : [...cart, line];
}

export const addLine = (cart: Line[], slug: string, qty: number, v?: string, note?: string) =>
  setQty(cart, slug, (cart.find((l) => lineKey(l) === lineKey({ slug, v }))?.qty ?? 0) + qty, v, note);

export function parseCart(raw: string | null): Line[] {
  try {
    const data: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(data)) return [];
    const text = (x: unknown) => (typeof x === 'string' && x ? x.slice(0, 200) : undefined);
    return data.reduce<Line[]>(
      (cart, l) => (typeof l?.slug === 'string' && Number.isInteger(l.qty) && l.qty > 0 ? addLine(cart, l.slug, l.qty, text(l.v), text(l.note)) : cart), []);
  } catch {
    return [];
  }
}

/** Prices always come from the catalogue, never from what is stored in the browser. */
export function cartTotals(cart: Line[], catalogue: Product[]) {
  const lines = cart.flatMap((l) => {
    const product = catalogue.find((p) => p.slug === l.slug);
    if (!product) return [];
    const variant = product.variants?.find((x) => x.id === l.v) ?? product.variants?.[0];
    const price = variant?.price ?? product.price;
    return [{ product, variant, line: l, price, qty: l.qty, total: price * l.qty }];
  });
  return {
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    subtotal: lines.reduce((n, l) => n + l.total, 0),
  };
}
