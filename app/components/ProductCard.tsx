'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addLine } from '@/lib/cart';
import type { Product } from '@/lib/filter';
import { discountPercent, formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { ecommerce, gaEvent } from '@/lib/ga';
import { track } from '@/lib/track';
import OfferBadge from './OfferBadge';
import { CompareButton, SaveButton } from './Extras';
import { useCart } from './useCart';

export default function ProductCard({ product: p }: { product: Product }) {
  const { update } = useCart();
  const [added, setAdded] = useState(false);
  const off = discountPercent(p.price, p.mrp);
  return (
    <li className="card">
      <Link href={`/product/${p.slug}`} className="card-image" tabIndex={-1} aria-hidden="true">
        <img src={productPhoto(p)} alt="" loading="lazy" />
      </Link>
      <div className="card-body">
        <OfferBadge offer={p.offer} />
        <h3><Link href={`/product/${p.slug}`}>{p.name}</Link></h3>
        <div className="card-row">
          <p className="price">
            <strong>{formatINR(p.price)}</strong>
            {off && <span><s>{formatINR(p.mrp!)}</s> {off}% off</span>}
          </p>
          <button className="pill pill-ink small" disabled={p.stock === 0} aria-label={`Add ${p.name} to cart`}
            onClick={(e) => { update((c) => addLine(c, p.slug, 1)); track('add_to_cart', p.slug); void gaEvent('add_to_cart', ecommerce([{ ...p, quantity: 1 }])); dispatchEvent(new CustomEvent('craftifue-added', { detail: e.currentTarget })); setAdded(true); setTimeout(() => setAdded(false), 1500); }}>
            <span aria-live="polite">{p.stock === 0 ? 'Sold out' : added ? 'Added' : 'Add'}</span>
          </button>
        </div>
        <div className="card-tools"><SaveButton slug={p.slug} /><CompareButton slug={p.slug} /></div>
      </div>
    </li>
  );
}
