'use client';
import { useMemo, useSyncExternalStore } from 'react';

/** A short list of product slugs (or words) kept only in this browser. */
export type ListName = 'craftifue-viewed' | 'craftifue-saved' | 'craftifue-compare' | 'craftifue-likes' | 'craftifue-picks-off';
const listeners = new Set<() => void>();
const memory = new Map<ListName, string>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  addEventListener('storage', fn);
  return () => { listeners.delete(fn); removeEventListener('storage', fn); };
}
const read = (key: ListName) => { try { return localStorage.getItem(key) ?? '[]'; } catch { return memory.get(key) ?? '[]'; } };
const parse = (raw: string | null): string[] => { try { const v = JSON.parse(raw ?? '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch { return []; } };

export function setList(key: ListName, next: (list: string[]) => string[]) {
  const value = JSON.stringify(next(parse(read(key))));
  memory.set(key, value);
  try { localStorage.setItem(key, value); } catch { /* memory only */ }
  listeners.forEach((fn) => fn());
}

export function useList(key: ListName) {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  return useMemo(() => ({ list: parse(raw), ready: raw !== null }), [raw]);
}
