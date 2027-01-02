'use client';
import { useState } from 'react';
import { useCatalog } from './Catalog';
import { chips, filterProducts, type Chip } from '@/lib/filter';
import ProductCard from './ProductCard';

export default function Products() {
  const [chip, setChip] = useState<Chip>('all');
  const demoProducts = useCatalog();
  const shown = filterProducts(demoProducts, chip).slice(0, 5);   // one full row on wide screens
  return (
    <section className="section products" aria-labelledby="products-title">
      <div className="products-head">
        <h2 id="products-title">From the studio</h2>
        <div className="chips" role="group" aria-label="Filter products">
          {chips.map((c) => (
            <button key={c.id} aria-pressed={chip === c.id} onClick={() => setChip(c.id)}>{c.label}</button>
          ))}
        </div>
      </div>
      {shown.length === 0 && <p>Nothing here yet. Choose “All” to see the catalogue.</p>}
      <ul className="grid">
        {shown.map((p) => <ProductCard key={p.slug} product={p} />)}
      </ul>
      <p className="demo-note">Pictures are illustrative, not photos of the actual item.</p>
    </section>
  );
}
