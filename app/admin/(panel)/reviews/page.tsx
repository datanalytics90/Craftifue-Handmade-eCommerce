import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { moderateReview } from '../../actions';

export default async function ReviewsAdmin() {
  await requireAdmin();
  const rows = await query<{ id: string; author: string; rating: number; title: string; body: string; status: string; product: string; verified: boolean; media: string[] }>(
    `select r.id, r.author, r.rating, r.title, r.body, r.status::text, r.verified, r.media, p.name product from "Review" r join "Product" p on p.id = r."productId" where not r.sample order by r.status, r."createdAt" desc limit 300`);
  return (
    <>
      <h1>Reviews</h1>
      <div className="scroll"><table><tbody>{rows.map((r) => (
        <tr key={r.id}><td>{r.product}<br /><small>{r.author}{r.verified && ' (bought)'}, {r.rating}/5</small></td><td className="pre"><b>{r.title}</b>{'\n'}{r.body}{r.media?.map((src, i) => <a key={src} href={src} target="_blank" rel="noreferrer">{'\n'}{src.endsWith('.mp4') ? 'Video' : 'Photo'} {i + 1}</a>)}</td><td>{r.status}</td>
          <td><form action={moderateReview} className="bar"><input type="hidden" name="id" value={r.id} /><button name="status" value="APPROVED" className="pill pill-ink small">Approve</button><button name="status" value="REJECTED" className="pill small">Reject</button></form></td></tr>
      ))}</tbody></table></div>
      {!rows.length && <p>No reviews yet.</p>}
    </>
  );
}
