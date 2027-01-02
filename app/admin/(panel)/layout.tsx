import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { logout } from '../actions';

const menu = [['/admin', 'Dashboard'], ['/admin/analytics', 'Analytics'], ['/admin/assistant', 'Assistant'], ['/admin/rewards', 'Rewards'], ['/admin/orders', 'Orders'], ['/admin/returns', 'Returns'], ['/admin/products', 'Products'], ['/admin/categories', 'Categories'],
  ['/admin/customers', 'Customers'], ['/admin/manage/coupons', 'Coupons'], ['/admin/manage/banners', 'Banners'], ['/admin/manage/pages', 'Pages'], ['/admin/manage/faq', 'FAQ'],
  ['/admin/reviews', 'Reviews'], ['/admin/carts', 'Saved carts'], ['/admin/messages', 'Messages'], ['/admin/manage/pincodes', 'Delivery pincodes'], ['/admin/settings', 'Settings'], ['/', 'View store']];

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
