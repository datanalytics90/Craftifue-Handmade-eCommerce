'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cartTotals } from '@/lib/cart';
import { useCatalog } from './Catalog';
import { nav } from '@/lib/content';
import SearchBox from './SearchBox';
import { useCart } from './useCart';

export default function Header({ tone }: { tone: 'light' | 'dark' }) {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => setSignedIn(/(^|; )cf_in=1/.test(document.cookie)), []);
  const { count } = cartTotals(useCart().cart, useCatalog());
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);

  return (
    <header className={`header header-${tone}`}>
      <Link href="/" className="logo">
        <img src={tone === 'light' ? '/brand/logo-on-dark.png' : '/brand/logo.png'} alt="Craftifue home" width={132} height={56} />
      </Link>
      <button className="menu-button" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen(!open)}>
        {open ? 'Close' : 'Menu'}
      </button>
      <nav id="site-nav" className={open ? 'nav open' : 'nav'} aria-label="Main">
        {nav.map((item) => (
          <Link key={item.href} href={item.href} onClick={() => setOpen(false)}>{item.label}</Link>
        ))}
      </nav>
      <div className="header-tools">
        <SearchBox />
        <Link href={signedIn ? '/account' : '/sign-in'} prefetch={false} className="account-button">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21c1-5 15-5 16 0" /></svg>
          <span>{signedIn ? 'My account' : 'Sign in / Register'}</span>
        </Link>
        <Link href="/cart" className="icon-button" aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6" /><circle cx="9" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
          {count > 0 && <span key={count} className="badge">{count}</span>}
        </Link>
        <Link href="/shop" className="pill pill-cream header-cta">Shop now</Link>
      </div>
    </header>
  );
}
