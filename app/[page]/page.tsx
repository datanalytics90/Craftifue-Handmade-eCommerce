import Link from 'next/link';
import { notFound } from 'next/navigation';
import { footer, nav } from '@/lib/content';
import Header from '../components/Header';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '-');
const known = new Set([
  ...nav.map((n) => n.href.slice(1)),
  ...footer.columns.flatMap((c) => c.links.map(slug)),
  ...footer.policies.map(slug),
  'our-story',
]);

export default async function Holding({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!known.has(page)) notFound();
  const title = page.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  return (
    <>
      <Header tone="dark" />
      <main id="main" className="section holding">
        <h1>{title}</h1>
        <p>This page is not built yet. It comes after the homepage is approved.</p>
        <Link className="pill pill-ink" href="/">Back to the homepage</Link>
      </main>
    </>
  );
}
