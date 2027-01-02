import Link from 'next/link';
import { gallery } from '@/lib/extras';
import { page } from '@/lib/seo';
import Shell from '../components/Shell';

export const metadata = page('Made with Craftifue', 'Craft made by our customers with Craftifue kits, bases and colours.', '/gallery');
export const revalidate = 60;

export default async function Gallery() {
  const photos = await gallery();
  return (
    <Shell crumbs={[['Made with Craftifue']]}>
      <div className="page-head"><h1>Made with Craftifue</h1><p>Work shared by our customers. To add yours, <Link className="link" href="/contact">write to us</Link>.</p></div>
      <div className="section tight">
        {!photos.length && <p>The first photos are coming soon.</p>}
        <ul className="cards gallery">{photos.map((g) => (
          <li key={g.id}>
            <figure className="info-card">
              <img src={g.image} alt={g.caption} loading="lazy" />
              <figcaption>{g.caption}{g.name && ` · by ${g.name}`}{g.product && <> · <Link className="link" href={`/product/${g.slug}`}>{g.product}</Link></>}</figcaption>
            </figure>
          </li>
        ))}</ul>
      </div>
    </Shell>
  );
}
