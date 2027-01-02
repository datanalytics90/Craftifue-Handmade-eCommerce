import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';
import { query } from '@/lib/db';
import { tierFor } from '@/lib/loyalty';
import { getSettings } from '@/lib/settings';

export default async function RewardsAdmin() {
  await requireAdmin();
  const s = await getSettings();
  const rows = await query<{ id: string; name: string; email: string; balance: number; earned: number; friends: number }>(`
    select u.id, u.name, u.email, sum(l.points)::int balance, coalesce(sum(l.points) filter (where l.points > 0), 0)::int earned,
      (select count(*)::int from "User" f where f."referredBy" = u.id) friends
    from "LoyaltyEntry" l join "User" u on u.id = l."userId" group by u.id order by earned desc limit 200`);
  return (
    <>
      <h1>Rewards</h1>
      <p>Loyalty is <b>{s.loyaltyEnabled === 'true' ? 'on' : 'off'}</b>. {s.pointsPer100} points per ₹100, each worth {s.pointValuePaise} paise. Tiers: Silver from {s.silverAt}, Gold from {s.goldAt}, Platinum from {s.platinumAt} points earned (Gold earns 10% more, Platinum 20% more). Referral {s.referralPoints}, birthday {s.birthdayPoints}. Change these in <Link href="/admin/settings">Settings</Link>.</p>
      <div className="scroll"><table>
        <thead><tr><th>Customer</th><th>Tier</th><th>Balance</th><th>Earned</th><th>Friends invited</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.id}><td>{r.name}<br />{r.email}</td><td>{tierFor(r.earned, s)}</td><td>{r.balance}</td><td>{r.earned}</td><td>{r.friends}</td></tr>)}</tbody>
      </table></div>
      {!rows.length && <p>No points have been given yet.</p>}
    </>
  );
}
