import { randomUUID } from 'node:crypto';
import { cartTotals, parseCart } from './cart';
import type { Product } from './filter';
import { query } from './db';

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** One open saved cart per email. Prices come from the catalogue, never from the browser. */
export async function saveCart(input: { email?: unknown; consent?: unknown; lines?: unknown }, catalogue: Product[]) {
  const email = String(input.email ?? '').trim().toLowerCase();
  if (input.consent !== true) return { ok: false, error: 'Tick the consent box so we may save your cart.' };
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  const { lines, subtotal } = cartTotals(parseCart(JSON.stringify(input.lines ?? [])), catalogue);
  if (!lines.length) return { ok: false, error: 'Your cart is empty.' };
  const items = JSON.stringify(lines.map((l) => ({ slug: l.product.slug, name: l.product.name, qty: l.qty, price: l.product.price })));
  const now = `(now() at time zone 'utc')`;
  const updated = await query(`update "AbandonedCart" set items = $2::jsonb, value = $3, consent = true, "updatedAt" = ${now}
    where email = $1 and not recovered returning id`, [email, items, subtotal]);
  if (!updated.length) await query(`insert into "AbandonedCart" (id, email, items, value, consent, "updatedAt")
    values ($4, $1, $2::jsonb, $3, true, ${now})`, [email, items, subtotal, randomUUID()]);
  return { ok: true };
}
