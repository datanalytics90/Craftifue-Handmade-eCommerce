'use client';
import Link from 'next/link';
import { useState } from 'react';
import { addLine, MAX_QTY } from '@/lib/cart';
import type { Product } from '@/lib/filter';
import { formatINR } from '@/lib/money';
import { ecommerce, gaEvent } from '@/lib/ga';
import { track } from '@/lib/track';
import { useCart } from './useCart';

export const SWATCHES: Record<string, string> = {
  red: '#b3372f', maroon: '#6d1f2c', pink: '#e59aae', orange: '#e07b39', yellow: '#e6bd3c', gold: '#c9a13b', green: '#5f7d4a', teal: '#2f7f7a',
  blue: '#33598f', navy: '#222d52', purple: '#6c4a86', black: '#1d1d1d', white: '#ffffff', silver: '#b9bcc2', brown: '#7a5236', cream: '#f3e7cf', terracotta: '#c4633f',
};
const list = (v?: string) => (v ?? '').split(',').map((x) => x.trim()).filter(Boolean);

export default function BuyBox({ product }: { product: Product }) {
  const { update } = useCart();
  const options = product.variants ?? [];
  const colours = list(product.custom?.colours), designs = list(product.custom?.designs);
  const [choice, setChoice] = useState(options.find((v) => v.stock > 0)?.id ?? options[0]?.id);
  const [qty, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [colour, setColour] = useState(colours[0] ?? '');
  const [design, setDesign] = useState(designs[0] ?? '');
  const [message, setMessage] = useState<'added' | 'note' | ''>('');
  const change = (n: number) => { setQuantity(Math.min(MAX_QTY, Math.max(1, n))); setMessage(''); };
  const soldOut = options.find((v) => v.id === choice)?.stock === 0;
  const takesText = !!product.custom && (product.custom.required !== false);
  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (takesText && !note.trim()) return setMessage('note');
    const custom = [colour && `Colour: ${colour}`, design && `Design: ${design}`, note.trim() && (colour || design ? `Text: ${note.trim()}` : note.trim())].filter(Boolean).join('; ');
    update((c) => addLine(c, product.slug, qty, options.length > 1 ? choice : undefined, custom || undefined));
    track('add_to_cart', product.slug);
    const option = options.find((v) => v.id === choice);
    void gaEvent('add_to_cart', ecommerce([{ ...product, price: option?.price ?? product.price, variantName: option?.name, quantity: qty }]));
    dispatchEvent(new CustomEvent('craftifue-added', { detail: e.currentTarget }));
    setMessage('added');
  };
  const chips = (title: string, items: string[], value: string, set: (v: string) => void) => items.length > 0 && (
    <fieldset className="choices"><legend>{title}</legend>
      {items.map((item) => <button key={item} type="button" aria-pressed={value === item} onClick={() => { set(item); setMessage(''); }}>
        {title === 'Colour' && SWATCHES[item.toLowerCase()] && <i style={{ background: SWATCHES[item.toLowerCase()] }} />}{item}
      </button>)}
    </fieldset>
  );
  return (
    <div className="buy">
      {options.length > 1 && (
        <label className="field">Option
          <select value={choice} onChange={(e) => { setChoice(e.target.value); setMessage(''); }}>
            {options.map((v) => <option key={v.id} value={v.id} disabled={v.stock === 0}>{v.name}, {formatINR(v.price)}{v.stock === 0 ? ' (sold out)' : ''}</option>)}
          </select>
        </label>
      )}
      {chips('Colour', colours, colour, setColour)}
      {chips('Design', designs, design, setDesign)}
      {takesText && <label className="field">{product.custom!.label}<input value={note} maxLength={product.custom!.max} onChange={(e) => { setNote(e.target.value); setMessage(''); }} /></label>}
      {product.custom && (note || colour || design) && (
        <figure className="custom-preview">
          <div style={{ background: SWATCHES[colour.toLowerCase()] ?? 'var(--cream)' }}><span>{note || design || product.name}</span></div>
          <figcaption>Preview of your choices. The finished piece is handmade and will differ a little.</figcaption>
        </figure>
      )}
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
