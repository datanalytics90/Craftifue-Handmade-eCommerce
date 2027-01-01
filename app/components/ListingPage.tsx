import { Suspense } from 'react';
import type { Product } from '@/lib/filter';
import Listing from './Listing';
import Shell from './Shell';

export default function ListingPage({ title, text, items, search, crumbs }: {
  title: string; text?: string; items?: Product[]; search?: boolean; crumbs: [string, string?][];
}) {
  return (
    <Shell crumbs={crumbs}>
      <div className="page-head"><h1>{title}</h1>{text && <p>{text}</p>}</div>
      <div className="section tight"><Suspense><Listing items={items} search={search} /></Suspense></div>
    </Shell>
  );
}
