import Link from 'next/link';
import Shell from './components/Shell';

export default function NotFound() {
  return (
    <Shell>
      <div className="page-head"><h1>Page not found</h1><p>The link may be old or mistyped.</p></div>
      <div className="section tight empty">
        <Link className="pill pill-ink" href="/shop">Browse the shop</Link>
        <Link className="link" href="/">Go to the homepage</Link>
      </div>
    </Shell>
  );
}
