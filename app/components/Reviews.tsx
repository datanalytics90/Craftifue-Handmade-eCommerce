import { hasDb, query } from '@/lib/db';
import ReviewForm from './ReviewForm';

export default async function Reviews({ slug }: { slug: string }) {
  if (!hasDb()) return null;
  const rows = await query<{ id: string; author: string; rating: number; title: string; body: string; verified: boolean }>(
    `select r.id, r.author, r.rating, r.title, r.body, r.verified from "Review" r join "Product" p on p.id = r."productId"
     where p.slug = $1 and r.status = 'APPROVED' and not r.sample order by r."createdAt" desc limit 20`, [slug]);
  return (
    <section className="section tight reviews">
      <h2>Reviews</h2>
      {rows.length ? <ul>{rows.map((r) => <li key={r.id}><b aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</b> {r.title}<p>{r.body}</p><small>{r.author}{r.verified && ', bought this item'}</small></li>)}</ul> : <p>No reviews yet.</p>}
      <ReviewForm slug={slug} />
    </section>
  );
}
