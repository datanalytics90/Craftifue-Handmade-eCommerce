import { demoProducts } from './catalog';
import { hasDb, query } from './db';
import type { Product } from './filter';
import { productPhoto } from './photos';

type Variant = NonNullable<Product['variants']>[number];
type Row = Product & { url: string | null; id: string; customRequired: boolean; customLabel: string; customMaxLength: number; customColours: string; customDesigns: string };

/** The live catalogue. Without a database the demo export is shown, so the site still builds. */
export async function getCatalog(): Promise<Product[]> {
  if (!hasDb()) return demoProducts.map((p) => ({ ...p, image: productPhoto(p) }));
  const rows = await query<Row>(`
    select p.name, p.slug, c.name as category, coalesce(parent.name, c.name) as "group",
      p.price, p.mrp, p.bestseller, p."isNew", p.stock, p.summary, p.description, p.material, p.dimensions, p.care, p."pairsWith",
      p.id, p."customRequired", p."customLabel", p."customMaxLength", p."customColours", p."customDesigns",
      (select i.url from "ProductImage" i where i."productId" = p.id order by i."sortOrder" limit 1) as url
    from "Product" p
    join "Category" c on c.id = p."categoryId"
    left join "Category" parent on parent.id = c."parentId"
    where p.active and c.active
    order by p.bestseller desc, p."createdAt" desc, p.name`);
  // MySQL cannot order values inside a JSON array, so options are read on their own and grouped here.
  const options = await query<Variant & { productId: string }>('select "productId", id, name, price, stock from "Variant" where active order by price, "sortOrder"');
  const variants = new Map<string, Variant[]>();
  for (const { productId, ...v } of options) variants.set(productId, [...(variants.get(productId) ?? []), v]);
  return rows.map(({ url, id, customRequired: required, customLabel, customMaxLength: max, customColours: colours, customDesigns: designs, ...p }) => ({
    ...p,
    variants: variants.get(id),
    custom: required || colours || designs ? { label: customLabel || 'Personalisation text', max, required, colours, designs } : undefined,
    image: productPhoto(p, url),
  }));
}
