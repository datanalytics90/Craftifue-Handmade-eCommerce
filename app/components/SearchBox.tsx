'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { suggest } from '@/lib/listing';
import { formatINR } from '@/lib/money';
import { productPhoto } from '@/lib/photos';
import { track } from '@/lib/track';
import { useCatalog } from './Catalog';

/** Search icon that opens a product autocomplete (arrow keys, Enter, Escape). */
export default function SearchBox() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(-1);
  const router = useRouter();
  const button = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const hits = suggest(useCatalog(), q);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => { setOpen(false); setQ(''); setActive(-1); };
  const go = (url: string) => { track('search', '', q.trim().slice(0, 100)); if (url.startsWith('/product/')) track('search_click', url.slice(9)); close(); router.push(url); };

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'Escape') { close(); button.current?.focus(); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) setActive((i) => (e.key === 'ArrowDown' ? (i + 1) % hits.length : (i <= 0 ? hits.length : i) - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (hits[active]) go(`/product/${hits[active].slug}`);
      else if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
    }
  }

  return (
    <div ref={root}>
      <button ref={button} className="icon-button" aria-label="Search products" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l5 5" /></svg>
      </button>
      {open && (
        <div className="search-panel">
          <input type="search" autoFocus role="combobox" aria-label="Search products" aria-expanded={hits.length > 0}
            aria-controls="search-results" aria-activedescendant={hits[active] ? `hit-${active}` : undefined} aria-autocomplete="list"
            placeholder="Try mandala, resin or coaster" value={q} onKeyDown={onKey}
            onChange={(e) => { setQ(e.target.value); setActive(-1); }} />
          <ul id="search-results" role="listbox" aria-label="Suggestions">
            {hits.map((p, i) => (
              <li key={p.slug} id={`hit-${i}`} role="option" aria-selected={i === active}>
                <Link href={`/product/${p.slug}`} onClick={() => { track('search', '', q.trim().slice(0, 100)); track('search_click', p.slug); close(); }} tabIndex={-1}>
                  <img src={productPhoto(p)} alt="" /><span>{p.name}<small>{p.category}</small></span><b>{formatINR(p.price)}</b>
                </Link>
              </li>
            ))}
          </ul>
          <p role="status">{q.trim() && !hits.length ? 'No products match that.' : ''}</p>
        </div>
      )}
    </div>
  );
}
