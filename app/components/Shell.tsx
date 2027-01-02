import Link from 'next/link';
import { siteUrl } from '@/lib/mail';
import { breadcrumbs } from '@/lib/seo';
import Header from './Header';
import JsonLd from './JsonLd';

export default function Shell({ crumbs = [], children }: { crumbs?: [string, string?][]; children: React.ReactNode }) {
  return (
    <>
      <Header tone="dark" />
      <main id="main">
        {crumbs.length > 0 && <JsonLd data={breadcrumbs(siteUrl(), crumbs)} />}
        {crumbs.length > 0 && (
          <nav className="crumbs" aria-label="Breadcrumb">
            <ol>
              <li><Link href="/">Home</Link></li>
              {crumbs.map(([label, href]) => <li key={label}>{href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}</li>)}
            </ol>
          </nav>
        )}
        {children}
      </main>
    </>
  );
}
