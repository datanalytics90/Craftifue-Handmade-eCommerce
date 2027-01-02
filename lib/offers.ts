// The badge a product carries while a coupon made for it is running.
import { query } from './db';

export type Offer = { label: string; ends?: string };
type Row = { code: string; type: string; value: number; minSubtotal: number; products: string; ends: Date | null };

export function offerLabel(c: Pick<Row, 'code' | 'type' | 'value' | 'minSubtotal'>): string {
  const what = c.type === 'PERCENT' ? `${c.value}% off` : c.type === 'FLAT' ? `₹${c.value / 100} off` : 'Free shipping';
  return `${what} with ${c.code}${c.minSubtotal > 0 ? ` on ₹${c.minSubtotal / 100}+` : ''}`;
}

/** One offer per product: the first running coupon that names it. */
export function bySlug(rows: Row[]): Map<string, Offer> {
  const offers = new Map<string, Offer>();
  for (const c of rows) for (const slug of c.products.split(',').filter(Boolean)) {
    if (!offers.has(slug)) offers.set(slug, { label: offerLabel(c), ends: c.ends ? `${c.ends.toISOString()}` : undefined });
  }
  return offers;
}

// to_jsonb keeps this query working before migration 003 has added the columns.
export async function productOffers() {
  return bySlug(await query<Row>(`select code, type::text type, value, "minSubtotal", to_jsonb(c)->>'products' products, "endsAt" at time zone 'utc' ends from "Coupon" c
    where active and "ownerEmail" is null and coalesce(to_jsonb(c)->>'products', '') <> '' and to_jsonb(c)->>'showBadge' = 'true'
      and ("startsAt" is null or "startsAt" <= (now() at time zone 'utc')) and ("endsAt" is null or "endsAt" > (now() at time zone 'utc'))
      and ("usageLimit" = 0 or "usedCount" < "usageLimit") order by value desc, code`));
}
