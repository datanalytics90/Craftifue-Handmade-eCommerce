'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cartTotals } from '@/lib/cart';
import { demoProducts } from '@/lib/catalog';
import { nav } from '@/lib/content';
import { useCart } from './useCart';

export default function Header({ tone }: { tone: 'light' | 'dark' }) {
  const [open, setOpen] = useState(false);
  const { count } = cartTotals(useCart().cart, demoProducts);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);

  return (
    <header className={`header header-${tone}`}>
      <Link href="/" className="wordmark">Craftifue</Link>
      <button className="menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
        {open ? 'Close' : 'Menu'}
      </button>
      <nav id="site-nav" className={open ? 'nav open' : 'nav'} aria-label="Main">
        {nav.map((item) => (
          <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
        ))}
      </nav>
      <div className="header-tools">
        <Link href="/search">Search</Link>
        <Link href="/cart">Cart {count > 0 && <span key={count} className="badge">{count}</span>}</Link>
        <Link href="/shop" className="pill pill-cream header-cta">Shop now</Link>
      </div>
    </header>
  );
}
