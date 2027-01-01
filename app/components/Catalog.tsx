'use client';
import { createContext, useContext } from 'react';
import type { Product } from '@/lib/filter';

const Catalog = createContext<Product[]>([]);
export const useCatalog = () => useContext(Catalog);
export default function CatalogProvider({ products, children }: { products: Product[]; children: React.ReactNode }) {
  return <Catalog.Provider value={products}>{children}</Catalog.Provider>;
}
