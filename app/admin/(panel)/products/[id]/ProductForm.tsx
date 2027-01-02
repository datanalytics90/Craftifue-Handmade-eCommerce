'use client';
import Link from 'next/link';
import { startTransition, useActionState, useState } from 'react';
import { editProduct } from '../../../actions';
import ImageField from './ImageField';

export type Values = {
  name: string; categoryId: string; summary: string; description: string; image: string;
  active: boolean; bestseller: boolean; isNew: boolean;
  material: string; dimensions: string; care: string; pairsWith: string;
  customRequired: boolean; customLabel: string; customColours: string; customDesigns: string;
  variants: { id: string; name: string; price: number; mrp: number; stock: number }[];
};

export default function ProductForm({ id, product: p, categories }: { id: string | null; product?: Values; categories: { id: string; name: string }[] }) {
  const [error, action, busy] = useActionState(editProduct.bind(null, id), '');
  const [extra, setExtra] = useState(p?.variants.length ? 0 : 1);
  const rows = [...(p?.variants ?? []), ...Array.from({ length: extra }, () => null)];
  // Submitting through onSubmit keeps what was typed when the server rejects the form.
  return (
    <form className="stack wide" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <label>Name<input name="name" defaultValue={p?.name} required /></label>
      <label>Category<select name="categoryId" defaultValue={p?.categoryId ?? ''} required>
        <option value="" disabled>Choose</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label>Short summary<input name="summary" defaultValue={p?.summary} /></label>
      <label>Description<textarea name="description" rows={6} defaultValue={p?.description} /></label>
      <label>Material<input name="material" defaultValue={p?.material} /></label>
      <label>Size<input name="dimensions" defaultValue={p?.dimensions} placeholder="such as 25 cm round" /></label>
      <label>Care<input name="care" defaultValue={p?.care} /></label>
      <label>Goes well with (product address names, comma separated)<input name="pairsWith" defaultValue={p?.pairsWith} placeholder="such as round-coaster-base, acrylic-colour-set" /></label>
      <fieldset>
        <legend>Personalisation</legend>
        <label>Colours shoppers can choose (comma separated)<input name="customColours" defaultValue={p?.customColours} placeholder="Red, Blue, Gold" /></label>
        <label>Designs shoppers can choose (comma separated)<input name="customDesigns" defaultValue={p?.customDesigns} placeholder="Floral, Geometric" /></label>
        <label>Text box label<input name="customLabel" defaultValue={p?.customLabel} placeholder="Name to write on it" /></label>
        <label className="check"><input type="checkbox" name="customRequired" defaultChecked={p?.customRequired} /> Ask the shopper for text</label>
      </fieldset>
      <ImageField initial={p?.image ?? ''} />
      <fieldset>
        <legend>Options, price in ₹ and stock</legend>
        {rows.map((v, i) => (
          <div className="variant" key={v?.id ?? `new-${i}`}>
            <input type="hidden" name="variantId" value={v?.id ?? ''} />
            <label>Option<input name="variantName" defaultValue={v?.name ?? 'Standard'} /></label>
            <label>Price<input name="price" inputMode="decimal" defaultValue={v ? v.price / 100 : ''} required /></label>
            <label>MRP<input name="mrp" inputMode="decimal" defaultValue={v ? v.mrp / 100 : ''} /></label>
            <label>Stock<input name="stock" inputMode="numeric" defaultValue={v?.stock ?? 0} required /></label>
          </div>
        ))}
        <button type="button" className="link" onClick={() => setExtra(extra + 1)}>Add another option</button>
      </fieldset>
      <label className="check"><input type="checkbox" name="active" defaultChecked={p?.active ?? true} /> Show on the store</label>
      <label className="check"><input type="checkbox" name="bestseller" defaultChecked={p?.bestseller} /> Bestseller</label>
      <label className="check"><input type="checkbox" name="isNew" defaultChecked={p?.isNew} /> New arrival</label>
      <p role="alert" className="error">{error}</p>
      <div className="bar"><button className="pill pill-ink" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button><Link className="link" href="/admin/products">Cancel</Link></div>
    </form>
  );
}
