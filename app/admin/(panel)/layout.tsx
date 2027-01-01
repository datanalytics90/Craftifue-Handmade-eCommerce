import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '../actions';

const menu = [['/admin', 'Dashboard'], ['/admin/products', 'Products'], ['/admin/categories', 'Categories'], ['/admin/orders', 'Orders'], ['/admin/carts', 'Saved carts'], ['/admin/messages', 'Messages'], ['/', 'View store']];

export default async function Panel({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <>
      <aside>
        <img src="/brand/logo-on-dark.png" alt="Craftifue" width={150} />
        <nav aria-label="Admin">{menu.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
        <form action={logout}><span>{admin.name}</span><button>Sign out</button></form>
      </aside>
      <main id="main">{children}</main>
    </>
  );
}
