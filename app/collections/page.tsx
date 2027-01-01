import { page } from '@/lib/seo';
import Link from 'next/link';
import { collections } from '@/lib/collections';
import Shell from '../components/Shell';

export const metadata = page('Collections', 'Browse Craftifue collections: festive pieces, wall décor, DIY kits, bases and blanks.', '/collections');
export default function Collections() {
  return (
    <Shell crumbs={[['Collections']]}>
      <div className="page-head"><h1>Collections</h1></div>
      <ul className="tiles section tight">
        {collections.map((c) => (
          <li key={c.slug} className="tile">
            <Link href={`/collections/${c.slug}`}><img src={c.image} alt="" /><div><h2>{c.title}</h2><p>{c.text}</p></div></Link>
          </li>
        ))}
      </ul>
    </Shell>
  );
}
