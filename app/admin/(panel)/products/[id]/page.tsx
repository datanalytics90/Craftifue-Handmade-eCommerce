import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import ProductForm, { type Values } from './ProductForm';

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const categories = await query<{ id: string; name: string }>('select id, name from "Category" order by name');
  let product: Values | undefined;
  if (id !== 'new') {
    const [row] = await query<Omit<Values, 'variants' | 'image'>>('select name, "categoryId", summary, description, active, bestseller, "isNew", material, dimensions, care, "pairsWith", "customRequired", "customLabel", "customColours", "customDesigns" from "Product" where id = $1', [id]);
    if (!row) notFound();
    const variants = await query<Values['variants'][number]>('select id, name, price, mrp, stock from "Variant" where "productId" = $1 order by "sortOrder", name', [id]);
    const [img] = await query<{ url: string }>('select url from "ProductImage" where "productId" = $1 order by "sortOrder" limit 1', [id]);
    product = { ...row, image: img && /^(https:\/\/|\/photos\/|\/media\/)/.test(img.url) ? img.url : '', variants };
  }
  return (
    <>
      <h1>{product ? 'Edit product' : 'Add product'}</h1>
      <ProductForm id={product ? id : null} product={product} categories={categories} />
    </>
  );
}
