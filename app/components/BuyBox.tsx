'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addLine, MAX_QTY } from '@/lib/cart';
import { useCart } from './useCart';

export default function BuyBox({ slug }: { slug: string }) {
  const { update } = useCart();
  const [qty, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const change = (n: number) => { setQuantity(Math.min(MAX_QTY, Math.max(1, n))); setAdded(false); };
  return (
    <div className="buy">
      <div className="qty" role="group" aria-label="Quantity">
        <button onClick={() => change(qty - 1)} disabled={qty === 1} aria-label="Decrease quantity">−</button>
        <output aria-live="polite">{qty}</output>
        <button onClick={() => change(qty + 1)} disabled={qty === MAX_QTY} aria-label="Increase quantity">+</button>
      </div>
      <button className="pill pill-ink" onClick={() => { update((c) => addLine(c, slug, qty)); setAdded(true); }}>Add to cart</button>
      <p role="status">{added && <>Added to your cart. <Link className="link" href="/cart">View cart</Link></>}</p>
    </div>
  );
}
