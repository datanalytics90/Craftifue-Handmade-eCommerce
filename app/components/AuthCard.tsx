import Link from 'next/link';

const tabs = [['/sign-in', 'Sign in'], ['/sign-up', 'Create account']];

/** Account pages: a turning mandala beside the form. `current` shows the sign-in / sign-up switch. */
export default function AuthCard({ title, current, children }: { title: string; current?: string; children: React.ReactNode }) {
  return (
    <div className="section tight">
      <div className="auth">
        <div className="auth-art">
          <div className="mandala" aria-hidden="true">
            <img src="/brand/ring-outer.svg" alt="" />
            <img src="/brand/ring-inner.svg" alt="" />
            <img src="/photos/mandalakit.webp" alt="" />
          </div>
          <p>Your orders, addresses and saved cart, in one place.</p>
        </div>
        <div className="account">
          {current && (
            <nav className="auth-tabs" data-current={current} aria-label="Account">
              {tabs.map(([href, label]) => <Link key={href} href={href} aria-current={href === current ? 'page' : undefined}>{label}</Link>)}
            </nav>
          )}
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
