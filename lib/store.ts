import { demoProducts } from './catalog';
import { hasDb, query } from './db';
import type { Product } from './filter';
import { productOffers } from './offers';
import { productPhoto } from './photos';

type Row = Product & { url: string | null };

/** The live catalogue. Without a database the demo export is shown, so the site still builds. */
export async function getCatalog(): Promise<Product[]> {
  if (!hasDb()) return demoProducts.map((p) => ({ ...p, image: productPhoto(p) }));
  const rows = await query<Row>(`
    select p.name, p.slug, c.name as category, coalesce(parent.name, c.name) as "group",
      p.price, p.mrp, p.bestseller, p."isNew", p.stock, p.summary, p.description, p.material, p.dimensions, p.care, p."pairsWith",
      (select json_agg(json_build_object('id', v.id, 'name', v.name, 'price', v.price, 'stock', v.stock) order by v.price, v."sortOrder") from "Variant" v where v."productId" = p.id and v.active) as variants,
      case when p."customRequired" or p."customColours" <> '' or p."customDesigns" <> '' then json_build_object('label', coalesce(nullif(p."customLabel", ''), 'Personalisation text'), 'max', p."customMaxLength",
        'required', p."customRequired", 'colours', p."customColours", 'designs', p."customDesigns") end as custom,
      (select i.url from "ProductImage" i where i."productId" = p.id order by i."sortOrder" limit 1) as url
    from "Product" p
    join "Category" c on c.id = p."categoryId"
    left join "Category" parent on parent.id = c."parentId"
    where p.active and c.active
    order by p.bestseller desc, p."createdAt" desc, p.name`);
  const offers = await productOffers();
  return rows.map(({ url, ...p }) => ({ ...p, image: productPhoto(p, url), offer: offers.get(p.slug) }));
}
