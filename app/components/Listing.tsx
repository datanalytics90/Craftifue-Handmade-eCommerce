'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCatalog } from './Catalog';
import type { Product } from '@/lib/filter';
import { applyListing, categories, parseListing, slugify, sorts } from '@/lib/listing';
import ProductCard from './ProductCard';

const prices = [200, 500, 1000];

/** Filters live in the URL, so a listing can be shared and Back works. */
export default function Listing({ items: given, search = false }: { items?: Product[]; search?: boolean }) {
  const all = useCatalog();
  const items = given ?? all;
  const path = usePathname();
  const params = useSearchParams();
  const state = parseListing(params);
  const shown = applyListing(items, state);
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    const url = next.size ? `${path}?${next}` : path;
    history[key === 'q' ? 'replaceState' : 'pushState'](null, '', url);
  };
  const cats = categories(items);
  const active = [
    state.q && ['q', `“${state.q}”`],
    state.category && ['category', cats.find((c) => slugify(c) === state.category) ?? state.category],
    state.max && ['max', `Up to ₹${state.max}`],
  ].filter(Boolean) as [string, string][];

  return (
    <div className="listing">
      <div className="filters">
        <label className={search ? 'grow' : ''}>Search
          <input type="search" value={state.q} autoFocus={search} placeholder="Try mandala or coaster" onChange={(e) => set('q', e.target.value)} />
        </label>
        {cats.length > 1 && (
          <label>Category
            <select value={state.category} onChange={(e) => set('category', e.target.value)}>
              <option value="">All categories</option>
              {cats.map((c) => <option key={c} value={slugify(c)}>{c}</option>)}
            </select>
          </label>
        )}
        <label>Price
          <select value={state.max ?? ''} onChange={(e) => set('max', e.target.value)}>
            <option value="">Any price</option>
            {prices.map((p) => <option key={p} value={p}>Up to ₹{p}</option>)}
          </select>
        </label>
        <label>Sort
          <select value={state.sort} onChange={(e) => set('sort', e.target.value === 'featured' ? '' : e.target.value)}>
            {sorts.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <div className="result-row">
        <p role="status">{shown.length} {shown.length === 1 ? 'product' : 'products'}</p>
        {active.map(([key, label]) => <button key={key} className="chip" onClick={() => set(key, '')} aria-label={`Remove filter ${label}`}>{label} ✕</button>)}
        {active.length > 0 && <button className="link" onClick={() => history.pushState(null, '', path)}>Reset all</button>}
      </div>
      {shown.length === 0
        ? <p className="empty">Nothing matches. Check the spelling, try a shorter word or reset the filters.</p>
        : <ul className="grid" key={`${state.category}-${state.sort}-${state.max}`}>{shown.map((p) => <ProductCard key={p.slug} product={p} />)}</ul>}
      <p className="demo-note">Demo catalogue. Images are illustrative and not photos of actual stock.</p>
    </div>
  );
}
