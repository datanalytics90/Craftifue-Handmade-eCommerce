import { query } from '@/lib/db';
import { siteUrl } from '@/lib/mail';
import { formatINR } from '@/lib/money';
import { account, perksFor, referralCode } from '@/lib/loyalty';
import { getSettings } from '@/lib/settings';
import { BirthdayForm, RedeemForm } from './RewardForms';

export default async function Rewards({ userId }: { userId: string }) {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return null;
  const me = await account(userId);
  const code = await referralCode(userId);
  const [u] = await query<{ birthday: string | null }>(`select to_char(birthday, 'DD Mon') birthday from "User" where id = $1`, [userId]);
  const history = await query<{ id: string; points: number; reason: string }>('select id, points, reason from "LoyaltyEntry" where "userId" = $1 order by "createdAt" desc limit 10', [userId]);
  const next = me.tier === 'Silver' ? ['Gold', Number(s.goldAt)] as const : me.tier === 'Gold' ? ['Platinum', Number(s.platinumAt)] as const : null;
  return (
    <section className="rewards">
      <h2>Rewards</h2>
      <p className="tier"><b>{me.balance} points</b> <span>{me.tier} member</span></p>
      <p>Each point is worth {formatINR(Number(s.pointValuePaise))}. You earn {s.pointsPer100} points for every ₹100 on delivered orders.{next && ` ${next[1] - me.earned} more points earned reaches ${next[0]}.`}</p>
      {(() => { const p = perksFor(me.tier, s); return p && <p>Your {p.tier} benefits at checkout: {[p.percent > 0 && `${p.percent}% off`, p.freeShipping && 'free shipping'].filter(Boolean).join(' and ')}.</p>; })()}
      <RedeemForm balance={me.balance} min={Number(s.minRedeemPoints)} />
      <p>Invite a friend. You both get {s.referralPoints} points after their first delivered order:<br /><code>{`${siteUrl()}/sign-up?ref=${code}`}</code></p>
      {u?.birthday ? <p>Birthday saved: {u.birthday}. We add {s.birthdayPoints} points on the day once you have received an order.</p> : <BirthdayForm points={s.birthdayPoints!} />}
      {history.length > 0 && <ul className="mini">{history.map((h) => <li key={h.id}><span>{h.reason}</span><b>{h.points > 0 ? `+${h.points}` : h.points}</b></li>)}</ul>}
    </section>
  );
}
