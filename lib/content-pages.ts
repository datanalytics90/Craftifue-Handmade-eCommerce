import { hasDb, query } from './db';

/** Public address -> ContentPage slug. */
export const PAGE_SLUGS: Record<string, string> = {
  'our-story': 'about', 'shipping-and-delivery': 'shipping-returns', 'returns-and-refunds': 'shipping-returns',
  'privacy-policy': 'privacy', 'terms-and-conditions': 'terms',
};

export async function dbPage(route: string) {
  if (!hasDb()) return null;
  const [row] = await query<{ title: string; body: string }>('select title, body from "ContentPage" where slug = $1', [PAGE_SLUGS[route] ?? route]);
  return row ?? null;
}
export const dbFaq = async () => (hasDb() ? query<{ q: string; a: string }>('select question q, answer a from "Faq" order by "sortOrder"') : []);
