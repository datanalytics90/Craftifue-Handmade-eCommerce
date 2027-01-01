'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addLine, MAX_QTY } from '@/lib/cart';
import type { Product } from '@/lib/filter';
import { formatINR } from '@/lib/money';
import { useCart } from './useCart';

export default function BuyBox({ product }: { product: Product }) {
  const { update } = useCart();
  const options = product.variants ?? [];
  const [choice, setChoice] = useState(options.find((v) => v.stock > 0)?.id ?? options[0]?.id);
  const [qty, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<'added' | 'note' | ''>('');
  const change = (n: number) => { setQuantity(Math.min(MAX_QTY, Math.max(1, n))); setMessage(''); };
  const soldOut = options.find((v) => v.id === choice)?.stock === 0;
  const add = () => {
    if (product.custom && !note.trim()) return setMessage('note');
    update((c) => addLine(c, product.slug, qty, options.length > 1 ? choice : undefined, note.trim() || undefined));
    setMessage('added');
  };
  return (
    <div className="buy">
      {options.length > 1 && (
        <label className="field">Option
          <select value={choice} onChange={(e) => { setChoice(e.target.value); setMessage(''); }}>
            {options.map((v) => <option key={v.id} value={v.id} disabled={v.stock === 0}>{v.name}, {formatINR(v.price)}{v.stock === 0 ? ' (sold out)' : ''}</option>)}
          </select>
        </label>
      )}
      {product.custom && <label className="field">{product.custom.label}<input value={note} maxLength={product.custom.max} onChange={(e) => { setNote(e.target.value); setMessage(''); }} /></label>}
      <div className="qty" role="group" aria-label="Quantity">
        <button onClick={() => change(qty - 1)} disabled={qty === 1} aria-label="Decrease quantity">−</button>
        <output aria-live="polite">{qty}</output>
        <button onClick={() => change(qty + 1)} disabled={qty === MAX_QTY} aria-label="Increase quantity">+</button>
      </div>
      <button className="pill pill-ink" disabled={soldOut} onClick={add}>{soldOut ? 'Sold out' : 'Add to cart'}</button>
      <p role="status">{message === 'note' && 'Enter the personalisation text first.'}{message === 'added' && <>Added to your cart. <Link className="link" href="/cart">View cart</Link></>}</p>
    </div>
  );
}
