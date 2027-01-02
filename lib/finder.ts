// Free product finder: budget, words and occasion matched against the real catalogue.
export type Item = { slug: string; name: string; category: string; group: string; price: number; stock: number; text: string; bestseller: boolean };
export type Pick = { slug: string; why: string };

const STOP = new Set('a an the for of to my me i we is are am in on with and or under below above within rs inr rupees some any can you show need want looking find gift gifts please something'.split(' '));
const OCCASIONS: Record<string, string[]> = {
  diwali: ['festive', 'diya'], festival: ['festive', 'diya'], wedding: ['decor', 'name plate'], housewarming: ['decor', 'name plate', 'wall'],
  birthday: ['kit', 'decor'], kids: ['kids'], child: ['kids'], beginner: ['kit'], artist: ['brush', 'colour', 'canvas'], mandala: ['mandala'], resin: ['resin', 'epoxy'],
};

/** The largest amount the shopper says they can spend, in paise. */
export function budgetOf(question: string): number | null {
  const m = question.replace(/,/g, '').match(/(?:under|below|within|upto|up to|less than|budget(?: of| is)?|₹|rs\.?|inr)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})/i);
  return m ? Number(m[1]) * 100 : null;
}

export function find(question: string, items: Item[], max = 4): Pick[] {
  const budget = budgetOf(question);
  const words = question.toLowerCase().match(/[a-z]{3,}/g)?.filter((w) => !STOP.has(w)) ?? [];
  const wanted = [...words, ...words.flatMap((w) => OCCASIONS[w] ?? [])].map((w) => w.replace(/s$/, ''));
  const scored = items.filter((p) => p.stock > 0 && (!budget || p.price <= budget)).map((p) => {
    const head = `${p.name} ${p.category} ${p.group}`.toLowerCase(), body = p.text.toLowerCase();
    const hits = [...new Set(wanted.filter((w) => head.includes(w) || body.includes(w)))];
    return { p, hits, score: hits.reduce((n, w) => n + (head.includes(w) ? 3 : 1), 0) };
  });
  // With only a budget (or only "a gift"), best sellers are an honest suggestion; unmatched words are not.
  const pool = scored.some((s) => s.score) ? scored.filter((s) => s.score) : budget || !words.length ? scored : [];
  return pool.sort((a, b) => b.score - a.score || Number(b.p.bestseller) - Number(a.p.bestseller) || a.p.price - b.p.price).slice(0, max).map(({ p, hits }) => ({
    slug: p.slug,
    why: [hits.length ? `Matches ${hits.slice(0, 3).join(', ')}` : p.bestseller ? 'A best seller' : 'In stock', budget ? 'within your budget' : ''].filter(Boolean).join(', '),
  }));
}
