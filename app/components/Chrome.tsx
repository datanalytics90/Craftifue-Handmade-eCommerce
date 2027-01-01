'use client';
import { usePathname } from 'next/navigation';

/** Hides storefront-only parts on the admin pages. */
export default function Chrome({ children }: { children: React.ReactNode }) {
  return usePathname().startsWith('/admin') ? null : children;
}
