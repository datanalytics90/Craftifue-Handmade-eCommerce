'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { nav } from '@/lib/content';

export default function Header({ tone }: { tone: 'light' | 'dark' }) {
  const [open, setOpen] = useState(false);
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
      <Link href="/shop" className="pill pill-cream header-cta">Shop now</Link>
    </header>
  );
}
