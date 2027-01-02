'use client';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { ecommerce, gaEvent } from '@/lib/ga';
import { cartTotals, lineKey, MAX_QTY, setQty } from '@/lib/cart';
import { useCatalog } from './Catalog';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import SaveCart from './SaveCart';
import { useCart } from './useCart';

export default function CartView() {
  const { cart, ready, update } = useCart();
  const demoProducts = useCatalog();
  const { lines, subtotal, count } = cartTotals(cart, demoProducts);
  const sold = lines.map((l) => ({ ...l.product, price: l.price, quantity: l.qty, variantName: l.variant?.name }));
  const seen = useRef(false);
  useEffect(() => {
    if (!ready || !sold.length || seen.current) return;
    seen.current = true;
    void gaEvent('view_cart', ecommerce(sold));
  });
  if (!ready) return <div className="section tight"><p>Loading your cart…</p></div>;
  if (!lines.length) return <div className="section tight empty"><p>Your cart is empty.</p><Link className="pill pill-ink" href="/shop">Browse the shop</Link></div>;
  return (
    <div className="split section tight">
      <ul className="lines">
        {lines.map(({ product: p, variant, line, price, qty, total }) => (
          <li key={lineKey(line)}>
            <img src={productPhoto(p)} alt="" />
            <div>
              <Link href={`/product/${p.slug}`}>{p.name}</Link>
              <p>{(p.variants?.length ?? 0) > 1 && `${variant?.name} · `}{formatINR(price)} each</p>
              {line.note && <p>Personalisation: {line.note}</p>}
              <div className="qty" role="group" aria-label={`Quantity of ${p.name}`}>
                <button onClick={() => update((c) => setQty(c, p.slug, qty - 1, line.v))} disabled={qty === 1} aria-label="Decrease">−</button>
                <output>{qty}</output>
                <button onClick={() => update((c) => setQty(c, p.slug, qty + 1, line.v))} disabled={qty === MAX_QTY} aria-label="Increase">+</button>
              </div>
              <button className="link" onClick={() => { update((c) => setQty(c, p.slug, 0, line.v)); void gaEvent('remove_from_cart', ecommerce([{ ...p, price, quantity: qty, variantName: variant?.name }])); }}>Remove</button>
            </div>
            <b>{formatINR(total)}</b>
          </li>
        ))}
      </ul>
      <aside className="summary">
        <h2>Summary</h2>
        <dl><div><dt>Items</dt><dd>{count}</dd></div><div><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div></dl>
        <p>Shipping, discounts and tax are shown at checkout.</p>
        <Link className="pill pill-ink" href="/checkout">Go to checkout</Link>
        <SaveCart lines={cart} />
      </aside>
    </div>
  );
}
