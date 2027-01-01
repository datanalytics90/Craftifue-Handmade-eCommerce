import Link from 'next/link';
import { footer } from '@/lib/content';

const slug = (s: string) => '/' + s.toLowerCase().replace(/[^a-z]+/g, '-');

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-contact">
          <img src="/brand/logo-on-dark.png" alt="Craftifue" width={220} height={93} />
          <p>{footer.email ? <a href={`mailto:${footer.email}`}>{footer.email}</a> : 'Business email to be added'}</p>
          <p>{footer.phone ?? 'Phone number to be added'}</p>
        </div>
        {footer.columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2>{col.title}</h2>
            <ul>{col.links.map((l) => <li key={l}><Link href={slug(l)}>{l}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="footer-base">
        <span>© {new Date().getFullYear()} Craftifue</span>
        {footer.policies.map((l) => <Link key={l} href={slug(l)}>{l}</Link>)}
      </div>
      <p className="footer-mark" aria-hidden="true">Craftifue</p>
    </footer>
  );
}
