'use client';
import Link from 'next/link';
import { useState } from 'react';
import { demoProducts } from '@/lib/catalog';
import { chips, filterProducts, type Chip } from '@/lib/filter';
import { discountPercent, formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';

export default function Products() {
  const [chip, setChip] = useState<Chip>('all');
  const shown = filterProducts(demoProducts, chip).slice(0, 4);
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
        {shown.map((p) => {
          const off = discountPercent(p.price, p.mrp);
          return (
            <li key={p.slug} className="card">
              <img src={productPhoto(p)} alt="" loading="lazy" />
              <div className="card-body">
                <h3>{p.name}</h3>
                <div className="card-row">
                  <p className="price">
                    <strong>{formatINR(p.price)}</strong>
                    {off && <span><s>{formatINR(p.mrp!)}</s> {off}% off</span>}
                  </p>
                  <Link className="pill pill-ink small" href="/shop" aria-label={`View ${p.name}`}>View</Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="demo-note">Demo catalogue. Artwork stands in until your product photography is added.</p>
    </section>
  );
}
