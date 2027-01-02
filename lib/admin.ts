import { randomUUID } from 'node:crypto';
import { pool, query } from './db';
import { slugify } from './listing';

export const ORDER_STATUSES = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];

/** Rupee text to integer paise, or null when it is not a valid amount. */
export function paise(text: unknown): number | null {
  const s = String(text ?? '').trim();
  return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(Number(s) * 100) : null;
}
export const whole = (text: unknown): number | null => (/^\d{1,6}$/.test(String(text ?? '').trim()) ? Number(text) : null);
export const imageOk = (url: string) => url === '' || url.startsWith('https://') || url.startsWith('/photos/') || url.startsWith('/media/');

export type ProductInput = {
  name: string; categoryId: string; summary: string; description: string; image: string;
  active: boolean; bestseller: boolean; isNew: boolean;
  material: string; dimensions: string; care: string; pairsWith: string;
  customRequired: boolean; customLabel: string; customColours: string; customDesigns: string;
  variants: { id?: string; name: string; price: number; mrp: number; stock: number }[];
};

export function parseProduct(form: FormData): { data?: ProductInput; error?: string } {
  const text = (k: string) => String(form.get(k) ?? '').trim();
  const ids = form.getAll('variantId').map(String);
  const col = (k: string) => form.getAll(k).map((v) => String(v).trim());
  const [names, prices, mrps, stocks] = ['variantName', 'price', 'mrp', 'stock'].map(col);
  const variants = names.map((name, i) => ({ id: ids[i] || undefined, name: name || 'Standard', price: paise(prices[i]), mrp: paise(mrps[i] || prices[i]), stock: whole(stocks[i]) }));
  if (!text('name')) return { error: 'Enter a product name.' };
  if (!text('categoryId')) return { error: 'Choose a category.' };
  if (!variants.length || variants.some((v) => !v.price || v.mrp === null || v.stock === null)) return { error: 'Each option needs a price above zero and a whole-number stock.' };
  if (variants.some((v) => v.mrp! < v.price!)) return { error: 'MRP cannot be lower than the price.' };
  if (!imageOk(text('image'))) return { error: 'The image address must start with https:// or /photos/.' };
  return { data: {
    name: text('name').slice(0, 200), categoryId: text('categoryId'), summary: text('summary').slice(0, 500),
    description: text('description').slice(0, 5000), image: text('image'),
    active: form.has('active'), bestseller: form.has('bestseller'), isNew: form.has('isNew'),
    material: text('material').slice(0, 300), dimensions: text('dimensions').slice(0, 200), care: text('care').slice(0, 500), pairsWith: text('pairsWith').slice(0, 500),
    customRequired: form.has('customRequired'), customLabel: text('customLabel').slice(0, 80), customColours: text('customColours').slice(0, 300), customDesigns: text('customDesigns').slice(0, 300),
    variants: variants as ProductInput['variants'],
  } };
}

/** Saves a product, its options and image together. The listed price is the cheapest option; stock is the total. */
export async function saveProduct(id: string | null, p: ProductInput): Promise<string> {
  const client = await pool().connect();
  const now = `(now() at time zone 'utc')`;
  try {
    await client.query('begin');
    const cheapest = p.variants.reduce((a, b) => (b.price < a.price ? b : a));
    const stock = p.variants.reduce((n, v) => n + v.stock, 0);
    const productId = id ?? randomUUID();
    const values = [productId, p.name, p.categoryId, p.summary, p.description, cheapest.price, cheapest.mrp, stock, p.active, p.bestseller, p.isNew];
    if (id) {
      await client.query(`update "Product" set name=$2, "categoryId"=$3, summary=$4, description=$5, price=$6, mrp=$7, stock=$8, active=$9, bestseller=$10, "isNew"=$11, "updatedAt"=${now} where id=$1`, values);
    } else {
      const base = slugify(p.name) || 'product';
      const taken = await client.query('select 1 from "Product" where slug = $1', [base]);
      await client.query(`insert into "Product" (id, name, "categoryId", summary, description, price, mrp, stock, active, bestseller, "isNew", slug, "updatedAt")
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,${now})`, [...values, taken.rowCount ? `${base}-${productId.slice(0, 6)}` : base]);
    }
    for (const [i, v] of p.variants.entries()) {
      if (v.id) await client.query('update "Variant" set name=$3, price=$4, mrp=$5, stock=$6 where id=$1 and "productId"=$2', [v.id, productId, v.name, v.price, v.mrp, v.stock]);
      else await client.query('insert into "Variant" (id, "productId", name, sku, price, mrp, stock, "sortOrder") values ($1,$2,$3,$4,$5,$6,$7,$8)',
        [randomUUID(), productId, v.name, `CF-${randomUUID().slice(0, 8).toUpperCase()}`, v.price, v.mrp, v.stock, i]);
    }
    const first = await client.query('select id from "ProductImage" where "productId"=$1 order by "sortOrder" limit 1', [productId]);
    if (first.rows[0] && p.image) await client.query('update "ProductImage" set url=$2, alt=$3 where id=$1', [first.rows[0].id, p.image, p.name]);
    else if (p.image) await client.query('insert into "ProductImage" (id, "productId", url, alt) values ($1,$2,$3,$4)', [randomUUID(), productId, p.image, p.name]);
    await client.query(`update "Product" set material=$2, dimensions=$3, care=$4, "pairsWith"=$5, "customRequired"=$6, "customLabel"=$7, "customColours"=$8, "customDesigns"=$9 where id=$1`,
      [productId, p.material, p.dimensions, p.care, p.pairsWith, p.customRequired, p.customLabel, p.customColours, p.customDesigns]);
    await client.query('commit');
    return productId;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

export async function addCategory(name: string) {
  const slug = slugify(name);
  if (!slug || (await query('select 1 from "Category" where slug = $1', [slug])).length) return false;
  await query('insert into "Category" (id, name, slug) values ($1, $2, $3)', [randomUUID(), name.trim().slice(0, 80), slug]);
  return true;
}
