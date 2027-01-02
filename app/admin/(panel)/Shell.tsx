'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '../actions';

const GROUPS: { name: string; icon: string; links: [string, string][] }[] = [
  { name: 'Overview', icon: 'M4 13h6V4H4zm10 7h6v-9h-6zM4 20h6v-4H4zm10-12h6V4h-6z', links: [['/admin', 'Dashboard'], ['/admin/analytics', 'Analytics'], ['/admin/reports', 'Reports']] },
  { name: 'Sales', icon: 'M5 8h14l-1 12H6zm4 0a3 3 0 0 1 6 0', links: [['/admin/orders', 'Orders'], ['/admin/returns', 'Returns'], ['/admin/carts', 'Saved carts'], ['/admin/bookings', 'Workshop bookings'], ['/admin/stock-alerts', 'Back-in-stock requests']] },
  { name: 'Catalogue', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.500l8 4.500 8-4.500M12 12v9', links: [['/admin/products', 'Products'], ['/admin/categories', 'Categories'], ['/admin/reviews', 'Reviews']] },
  { name: 'Customers', icon: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10a8 8 0 0 1 16 0', links: [['/admin/customers', 'Customers'], ['/admin/messages', 'Messages'], ['/admin/rewards', 'Rewards'], ['/admin/assistant', 'Assistant']] },
  { name: 'Marketing', icon: 'M3 10v4h4l9 5V5l-9 5zm17-1v6', links: [['/admin/manage/coupons', 'Coupons'], ['/admin/manage/banners', 'Banners'], ['/admin/manage/workshops', 'Workshops']] },
  { name: 'Content', icon: 'M6 3h8l4 4v14H6zm8 0v4h4M9 12h6M9 16h6', links: [['/admin/manage/pages', 'Pages'], ['/admin/manage/faq', 'FAQ'], ['/admin/manage/guides', 'Kit guides'], ['/admin/manage/gallery', 'Customer gallery']] },
  { name: 'Configuration', icon: 'M4 7h10m4 0h2M4 17h2m4 0h10M16 4v6M8 14v6', links: [['/admin/manage/pincodes', 'Delivery pincodes'], ['/admin/settings', 'Settings']] },
];

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);

const at = (path: string, href: string) => (href === '/admin' ? path === href : path === href || path.startsWith(`${href}/`));

export default function Shell({ name, children }: { name: string; children: React.ReactNode }) {
  const path = usePathname();
  const group = GROUPS.find((g) => g.links.some(([href]) => at(path, href))) ?? GROUPS[0]!;
  const page = group.links.find(([href]) => at(path, href))?.[1] ?? 'Dashboard';
  const [open, setOpen] = useState<string[]>([group.name]);
  const [menu, setMenu] = useState(false);
  // Moving to another page opens its group and closes the phone menu.
  useEffect(() => { setOpen((o) => (o.includes(group.name) ? o : [...o, group.name])); setMenu(false); }, [path, group.name]);

  return (
    <>
      <aside data-open={menu}>
        <Link href="/admin" className="brand"><img src="/brand/logo-on-dark.png" alt="Craftifue" width={136} /></Link>
        <nav aria-label="Admin">
          {GROUPS.map((g) => {
            const shown = open.includes(g.name);
            return (
              <div key={g.name} className="group" data-open={shown} data-current={g === group}>
                <button type="button" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((n) => n !== g.name) : [...open, g.name])}>
                  <Icon d={g.icon} /><span>{g.name}</span><i aria-hidden="true" />
                </button>
                <div className="sub" inert={!shown}><div>
                  {g.links.map(([href, label]) => <Link key={href} href={href} aria-current={at(path, href) ? 'page' : undefined}>{label}</Link>)}
                </div></div>
              </div>
            );
          })}
        </nav>
        <form action={logout}><b aria-hidden="true">{name.slice(0, 1).toUpperCase()}</b><span>{name}</span><button>Sign out</button></form>
      </aside>
      {menu && <button type="button" className="scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
      <div className="workspace">
        <header className="topbar">
          <button type="button" className="burger" aria-expanded={menu} onClick={() => setMenu(!menu)}>Menu</button>
          <p><span>{group.name}</span>{page}</p>
          <a href="/" target="_blank" rel="noreferrer" className="pill small">View store</a>
        </header>
        <main id="main" key={path}>{children}</main>
      </div>
    </>
  );
}
