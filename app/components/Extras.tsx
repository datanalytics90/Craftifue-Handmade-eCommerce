'use client';
import { ecommerce, gaEvent } from '@/lib/ga';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { addLine } from '@/lib/cart';
import type { Product } from '@/lib/filter';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { bundle, recommend } from '@/lib/recommend';
import { track } from '@/lib/track';
import { useCatalog } from './Catalog';
import ProductCard from './ProductCard';
import { useCart } from './useCart';
import { setList, useList } from './useList';

const MAX_COMPARE = 4;
const toggle = (slug: string, max: number) => (list: string[]) => (list.includes(slug) ? list.filter((x) => x !== slug) : [slug, ...list].slice(0, max));

/** Remembers the visit (in this browser only) and counts it for the owner. */
export function ViewTracker({ slug }: { slug: string }) {
  const off = useList('craftifue-picks-off').list.length > 0;
  const product = useCatalog().find((p) => p.slug === slug);
  useEffect(() => { track('product_view', slug); }, [slug]);
  const seen = useRef('');
  useEffect(() => {
    if (!product || seen.current === slug) return;
    seen.current = slug;
    void gaEvent('view_item', ecommerce([{ ...product, quantity: 1 }]));
  }, [product, slug]);
  useEffect(() => { if (!off) setList('craftifue-viewed', (l) => [slug, ...l.filter((x) => x !== slug)].slice(0, 20)); }, [slug, off]);
  return null;
}

/** Counts one event per page load; `once` stops a reload from counting it again. */
export function Track({ type, once }: { type: string; once?: string }) {
  useEffect(() => {
    try {
      if (once && sessionStorage.getItem(`craftifue-${type}-${once}`)) return;
      if (once) sessionStorage.setItem(`craftifue-${type}-${once}`, '1');
    } catch { /* count it anyway */ }
    track(type);
  }, [type, once]);
  return null;
}

export function SaveButton({ slug }: { slug: string }) {
  const saved = useList('craftifue-saved').list.includes(slug);
  return <button type="button" className="link" aria-pressed={saved} onClick={() => setList('craftifue-saved', toggle(slug, 50))}>{saved ? '♥ Saved' : '♡ Save'}</button>;
}

export function CompareButton({ slug }: { slug: string }) {
  const { list } = useList('craftifue-compare');
  const on = list.includes(slug);
  return <button type="button" className="link" aria-pressed={on} disabled={!on && list.length >= MAX_COMPARE}
    onClick={() => { if (!on) track('compare', slug); setList('craftifue-compare', toggle(slug, MAX_COMPARE)); }}>{on ? '✓ Comparing' : 'Compare'}</button>;
}

export function CompareBar() {
  const { list } = useList('craftifue-compare');
  const path = usePathname();
  if (!list.length || path === '/compare' || path === '/checkout') return null;
  return (
    <div className="compare-bar" role="region" aria-label="Product comparison">
      <span>{list.length} of {MAX_COMPARE} chosen</span>
      <Link className="pill pill-cream small" href="/compare">Compare</Link>
      <button type="button" className="link" onClick={() => setList('craftifue-compare', () => [])}>Clear</button>
    </div>
  );
}

export function Bundle({ slug }: { slug: string }) {
  const all = useCatalog();
  const { update } = useCart();
  const [added, setAdded] = useState(false);
  const main = all.find((p) => p.slug === slug);
  const others = bundle(all, slug);
  if (!main || !others.length || main.stock === 0 || main.custom?.required) return null;
  const set = [main, ...others.filter((p) => !p.custom?.required)];
  if (set.length < 2) return null;
  return (
    <section className="section tight">
      <h2>Goes well together</h2>
      <ul className="bundle">{set.map((p) => <li key={p.slug}><Link href={`/product/${p.slug}`}><img src={productPhoto(p)} alt="" loading="lazy" /><span>{p.name}</span><b>{formatINR(p.price)}</b></Link></li>)}</ul>
      <button className="pill pill-ink" onClick={() => { update((c) => set.reduce((cart, p) => addLine(cart, p.slug, 1), c)); track('add_to_cart', slug, 'bundle'); void gaEvent('add_to_cart', ecommerce(set.map((p) => ({ ...p, quantity: 1 })))); setAdded(true); }}>
        Add all {set.length} for {formatINR(set.reduce((n, p) => n + p.price, 0))}
      </button>
      <p role="status">{added && <>Added to your cart. <Link className="link" href="/cart">View cart</Link></>}</p>
    </section>
  );
}

let history: Promise<string[]> | null = null;
let features: Promise<{ picks: boolean }> | null = null;

/** "Picked for you", with the controls to steer it, clear it or turn it off. */
export function Picks() {
  const all = useCatalog();
  const viewed = useList('craftifue-viewed'), saved = useList('craftifue-saved'), likes = useList('craftifue-likes'), off = useList('craftifue-picks-off');
  const [bought, setBought] = useState<string[]>([]);
  const [on, setOn] = useState(false);
  useEffect(() => {
    features ??= fetch('/api/assistant').then((r) => r.json()).catch(() => ({ picks: false }));
    history ??= fetch('/api/me').then((r) => r.json()).then((d) => d.bought ?? []).catch(() => []);
    void features.then((f) => setOn(!!f.picks));
    void history.then(setBought);
  }, []);
  if (!on || !off.ready) return null;
  if (off.list.length) return <p className="section tight picks-off">Personal picks are off. <button className="link" onClick={() => setList('craftifue-picks-off', () => [])}>Turn on</button></p>;
  const picks = recommend(all, { viewed: viewed.list, saved: saved.list, bought, likes: likes.list });
  const groups = [...new Set(all.map((p) => p.group))];
  if (!picks.length && !viewed.list.length) return null;
  return (
    <section className="section tight">
      <h2>Picked for you</h2>
      <div className="chips" role="group" aria-label="What you like">
        {groups.map((g) => <button key={g} type="button" aria-pressed={likes.list.includes(g)} onClick={() => setList('craftifue-likes', toggle(g, 10))}>{g}</button>)}
      </div>
      <ul className="grid">{picks.map((p: Product) => <ProductCard key={p.slug} product={p} />)}</ul>
      <p className="privacy">Based on what you viewed and saved in this browser{bought.length ? ' and your past orders' : ''}.{' '}
        <button className="link" onClick={() => { setList('craftifue-viewed', () => []); setList('craftifue-saved', () => []); setList('craftifue-likes', () => []); }}>Clear my history</button>{' '}
        <button className="link" onClick={() => { setList('craftifue-viewed', () => []); setList('craftifue-picks-off', () => ['off']); }}>Turn off</button>
      </p>
    </section>
  );
}
