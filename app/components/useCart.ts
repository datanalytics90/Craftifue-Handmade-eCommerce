'use client';
import { useMemo, useSyncExternalStore } from 'react';
import { parseCart, type Line } from '@/lib/cart';

const KEY = 'craftifue-cart';
const listeners = new Set<() => void>();
let memory: string | null = null; // used when storage is blocked

const read = () => { try { return localStorage.getItem(KEY) ?? '[]'; } catch { return memory ?? '[]'; } };
function subscribe(fn: () => void) {
  listeners.add(fn);
  addEventListener('storage', fn);
  return () => { listeners.delete(fn); removeEventListener('storage', fn); };
}

export function useCart() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const cart = useMemo(() => parseCart(raw), [raw]);
  const update = (next: (c: Line[]) => Line[]) => {
    memory = JSON.stringify(next(parseCart(read())));
    try { localStorage.setItem(KEY, memory); } catch { /* keep in memory */ }
    listeners.forEach((fn) => fn());
  };
  return { cart, ready: raw !== null, update };
}
