'use client';
import Link from 'next/link';
import { cartTotals, MAX_QTY, setQty } from '@/lib/cart';
import { useCatalog } from './Catalog';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import SaveCart from './SaveCart';
import { useCart } from './useCart';

export default function CartView() {
  const { cart, ready, update } = useCart();
  const demoProducts = useCatalog();
  const { lines, subtotal, count } = cartTotals(cart, demoProducts);
  if (!ready) return <div className="section tight"><p>Loading your cart…</p></div>;
  if (!lines.length) return <div className="section tight empty"><p>Your cart is empty.</p><Link className="pill pill-ink" href="/shop">Browse the shop</Link></div>;
  return (
    <div className="split section tight">
      <ul className="lines">
        {lines.map(({ product: p, qty, total }) => (
          <li key={p.slug}>
            <img src={productPhoto(p)} alt="" />
            <div>
              <Link href={`/product/${p.slug}`}>{p.name}</Link>
              <p>{formatINR(p.price)} each</p>
              <div className="qty" role="group" aria-label={`Quantity of ${p.name}`}>
                <button onClick={() => update((c) => setQty(c, p.slug, qty - 1))} disabled={qty === 1} aria-label="Decrease">−</button>
                <output>{qty}</output>
                <button onClick={() => update((c) => setQty(c, p.slug, qty + 1))} disabled={qty === MAX_QTY} aria-label="Increase">+</button>
              </div>
              <button className="link" onClick={() => update((c) => setQty(c, p.slug, 0))}>Remove</button>
            </div>
            <b>{formatINR(total)}</b>
          </li>
        ))}
      </ul>
      <aside className="summary">
        <h2>Summary</h2>
        <dl><div><dt>Items</dt><dd>{count}</dd></div><div><dt>Subtotal</dt><dd>{formatINR(subtotal)}</dd></div></dl>
        <p>Shipping and tax are added once the rules are confirmed.</p>
        <Link className="pill pill-ink" href="/checkout">Go to checkout</Link>
        <SaveCart lines={cart} />
      </aside>
    </div>
  );
}
