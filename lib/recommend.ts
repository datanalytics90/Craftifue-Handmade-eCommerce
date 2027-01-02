import type { Product } from './filter';

export type Signals = { viewed: string[]; saved: string[]; bought: string[]; likes: string[] };

/** Scores products by how close they are to what the shopper viewed, saved, bought or said they like. */
export function recommend(all: Product[], s: Signals, max = 4): Product[] {
  const by = new Map(all.map((p) => [p.slug, p]));
  const weight = new Map<string, number>();
  const add = (key: string, n: number) => weight.set(key, (weight.get(key) ?? 0) + n);
  for (const [slugs, n] of [[s.viewed, 1], [s.saved, 3], [s.bought, 2]] as const) {
    for (const p of slugs.map((slug) => by.get(slug)).filter((p): p is Product => !!p)) { add(p.category, n * 2); add(p.group, n); }
  }
  for (const group of s.likes) add(group, 8);
  return all.filter((p) => p.stock !== 0 && !s.bought.includes(p.slug) && !s.viewed.slice(0, 3).includes(p.slug))
    .map((p) => ({ p, score: (weight.get(p.category) ?? 0) + (weight.get(p.group) ?? 0) + (s.saved.includes(p.slug) ? 5 : 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || Number(b.p.bestseller) - Number(a.p.bestseller))
    .slice(0, max).map((x) => x.p);
}

/** Owner-chosen companions first, then best sellers that go with this kind of item. */
export function bundle(all: Product[], slug: string, max = 2): Product[] {
  const main = all.find((p) => p.slug === slug);
  if (!main) return [];
  const chosen = (main.pairsWith ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const picked = chosen.map((c) => all.find((p) => p.slug === c)).filter((p): p is Product => !!p);
  const auto = all.filter((p) => p.slug !== slug && p.group === main.group && p.category !== main.category)
    .sort((a, b) => Number(b.bestseller) - Number(a.bestseller) || a.price - b.price);
  return [...picked, ...auto.filter((p) => !picked.includes(p))].filter((p) => p.stock !== 0 && p.slug !== slug).slice(0, max);
}
