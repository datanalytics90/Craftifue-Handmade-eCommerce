import Link from 'next/link';
import { footer } from '@/lib/content';
import { getSettings } from '@/lib/settings';

const slug = (s: string) => '/' + s.toLowerCase().replace(/[^a-z]+/g, '-');

export default async function Footer() {
  const s = await getSettings();
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-contact">
          <img src="/brand/logo-on-dark.png" alt="Craftifue" width={220} height={93} />
          {s.supportEmail && <p><a href={`mailto:${s.supportEmail}`}>{s.supportEmail}</a></p>}
          {s.supportPhone && <p><a href={`tel:${s.supportPhone}`}>{s.supportPhone}</a></p>}
          {s.instagram.startsWith('https://') && <p><a href={s.instagram} rel="noreferrer">Instagram</a></p>}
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
