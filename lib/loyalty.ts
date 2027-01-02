import { randomBytes, randomUUID } from 'node:crypto';
import { query } from './db';
import { formatINR } from './money';
import { tx } from './orders';
import type { Perks } from './pricing';
import { getSettings, type Settings } from './settings';

const BONUS = { Iron: 0, Gold: 10, Platinum: 20 } as const;
const RANK = { Iron: 0, Gold: 1, Platinum: 2 } as const;
export type Tier = keyof typeof BONUS;

export const tierFor = (earned: number, s: Settings): Tier =>
  earned >= Number(s.platinumAt) ? 'Platinum' : earned >= Number(s.goldAt) ? 'Gold' : 'Iron';

export function perksFor(tier: Tier, s: Settings): Perks | null {
  const percent = Number(tier === 'Platinum' ? s.platinumDiscount : tier === 'Gold' ? s.goldDiscount : 0) || 0;
  const freeShipping = (tier === 'Platinum' ? s.platinumFreeShipping : tier === 'Gold' ? s.goldFreeShipping : '') === 'true';
  return percent > 0 || freeShipping ? { label: `${tier} member discount`, percent, freeShipping } : null;
}

export type Slab = { from: number; percent: number };
/** Reads "2000:5, 4000:10" (rupees : percent) as paise, smallest first. */
export const spendSlabs = (text: string): Slab[] => text.split(',').flatMap((part) => {
  const m = part.trim().match(/^(\d{1,7})\s*:\s*(\d{1,2})$/);
  return m ? [{ from: Number(m[1]) * 100, percent: Number(m[2]) }] : [];
}).sort((a, b) => a.from - b.from);

/** The larger of the spend discount and the tier discount applies; they are never added together. */
export function bestPerks(amount: number, tier: Perks | null, s: Settings): Perks | null {
  const slab = spendSlabs(s.spendDiscounts).filter((x) => amount >= x.from).at(-1);
  if (!slab || slab.percent <= (tier?.percent ?? 0)) return tier;
  const label = s.spendDiscountBasis === 'past' ? `Loyal customer discount (${slab.percent}%)` : `${formatINR(slab.from)}+ order discount (${slab.percent}%)`;
  return { label, percent: slab.percent, freeShipping: !!tier?.freeShipping };
}

/** Checkout benefits for this order. Guests get the order-value discount too. */
export async function checkoutPerks(userId: string | null | undefined, subtotal: number, s: Settings): Promise<{ perks: Perks | null; nudge: string }> {
  const byPast = s.spendDiscountBasis === 'past';
  const tier = userId && s.loyaltyEnabled === 'true' ? perksFor((await account(userId)).tier, s) : null;
  let amount = subtotal;
  if (byPast) {
    const [row] = userId ? await query<{ spent: number }>(`select coalesce(sum(subtotal - discount), 0)::float8 spent from "Order" where "userId" = $1 and status = 'DELIVERED'`, [userId]) : [];
    amount = row?.spent ?? 0;
  }
  const perks = bestPerks(amount, tier, s);
  const next = byPast ? undefined : spendSlabs(s.spendDiscounts).find((x) => x.from > subtotal && x.percent > (perks?.percent ?? 0));
  return { perks, nudge: next && subtotal > 0 ? `Add ${formatINR(next.from - subtotal)} more to get ${next.percent}% off.` : '' };
}

/** How many hours before everyone else this shopper may use a sale code. */
export async function earlyHours(userId: string | null | undefined, s: Settings): Promise<number> {
  const hours = Math.min(Number(s.saleEarlyHours) || 0, 720);
  if (!userId || !hours) return 0;
  const { tier } = await account(userId);
  return RANK[tier] >= (RANK[s.saleEarlyTier as Tier] ?? 0) ? hours : 0;
}

/** Sale codes this shopper can use now that are not yet open to everyone. */
export async function earlySales(userId: string) {
  const hours = await earlyHours(userId, await getSettings());
  if (!hours) return [];
  return query<{ code: string; description: string; startsAt: Date }>(`select code, description, "startsAt" from "Coupon"
    where active and "showOnSite" and "ownerEmail" is null and "startsAt" > (now() at time zone 'utc')
      and "startsAt" <= (now() at time zone 'utc') + make_interval(hours => $1) and ("endsAt" is null or "endsAt" > (now() at time zone 'utc'))
    order by "startsAt" limit 10`, [hours]);
}

/** Points for money spent on goods, with the member's tier bonus. */
export const pointsFor = (spentPaise: number, tier: Tier, s: Settings) =>
  Math.floor((Math.max(spentPaise, 0) / 10000) * Number(s.pointsPer100) * (1 + BONUS[tier] / 100));

/** `ref` is unique, so the same event can never add points twice. */
const add = (userId: string, points: number, reason: string, ref: string) =>
  query('insert into "LoyaltyEntry" (id, "userId", points, reason, ref) values ($1,$2,$3,$4,$5) on conflict (ref) do nothing', [randomUUID(), userId, points, reason, ref]);

export async function account(userId: string) {
  const [row] = await query<{ balance: number; earned: number }>(`select coalesce(sum(points), 0)::int balance,
    coalesce(sum(points) filter (where points > 0), 0)::int earned from "LoyaltyEntry" where "userId" = $1`, [userId]);
  return { ...row, tier: tierFor(row.earned, await getSettings()) };
}

/** Call after any order status change. */
export async function orderPoints(orderId: string) {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return;
  const [o] = await query<{ userId: string | null; number: string; status: string; spent: number }>(
    'select "userId", number, status::text status, (subtotal - discount) spent from "Order" where id = $1', [orderId]);
  if (!o?.userId) return;
  if (o.status === 'DELIVERED') {
    await add(o.userId, pointsFor(o.spent, (await account(o.userId)).tier, s), `Order ${o.number}`, `order:${orderId}`);
    const [u] = await query<{ referredBy: string | null }>('select "referredBy" from "User" where id = $1', [o.userId]);
    if (u?.referredBy) {
      await add(o.userId, Number(s.referralPoints), 'Joined through a friend', `referred:${o.userId}`);
      await add(u.referredBy, Number(s.referralPoints), 'A friend placed their first order', `referrer:${o.userId}`);
    }
  } else if (o.status === 'RETURNED') {
    await query(`insert into "LoyaltyEntry" (id, "userId", points, reason, ref)
      select $1, "userId", -points, 'Order returned', $3 from "LoyaltyEntry" where ref = $2 on conflict (ref) do nothing`, [randomUUID(), `order:${orderId}`, `return:${orderId}`]);
  }
}

/** Turns points into a single-use coupon that only this email can use. */
export async function redeem(user: { id: string; email: string }, points: number): Promise<{ code?: string; error?: string }> {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return { error: 'Rewards are not switched on.' };
  if (!Number.isInteger(points) || points < Number(s.minRedeemPoints)) return { error: `Redeem at least ${s.minRedeemPoints} points.` };
  const value = points * Number(s.pointValuePaise);
  if (value < 100) return { error: 'That is too few points to make a coupon.' };
  const code = `RW-${randomBytes(4).toString('hex').toUpperCase()}`;
  return tx(async (c) => {
    // One redemption at a time per customer, so a balance cannot be spent twice.
    await c.query('select pg_advisory_xact_lock(hashtext($1))', [user.id]);
    const { rows: [b] } = await c.query('select coalesce(sum(points), 0)::int n from "LoyaltyEntry" where "userId" = $1', [user.id]);
    if (b.n < points) return { error: 'You do not have that many points.' };
    await c.query(`insert into "Coupon" (id, code, description, type, value, "minSubtotal", "usageLimit", "ownerEmail", "endsAt")
      values ($1,$2,'Reward points','FLAT',$3,$3,1,$4, (now() at time zone 'utc') + interval '90 days')`, [randomUUID(), code, value, user.email.toLowerCase()]);
    await c.query('insert into "LoyaltyEntry" (id, "userId", points, reason, ref) values ($1,$2,$3,$4,$5)', [randomUUID(), user.id, -points, `Coupon ${code}`, `redeem:${code}`]);
    return { code };
  });
}

export async function referralCode(userId: string): Promise<string> {
  const [u] = await query<{ referralCode: string }>(`update "User" set "referralCode" = coalesce("referralCode", $2) where id = $1 returning "referralCode"`,
    [userId, randomBytes(5).toString('hex')]);
  return u.referralCode;
}

/** Once a year, on the saved birthday, for customers who have received an order (so empty accounts cannot collect points). */
export async function birthdayPoints(): Promise<number> {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return 0;
  const users = await query<{ id: string; year: number }>(`select id, extract(year from now() at time zone 'Asia/Kolkata')::int "year" from "User"
    where to_char(birthday, 'MM-DD') = to_char(now() at time zone 'Asia/Kolkata', 'MM-DD') and not blocked
    and exists (select 1 from "Order" o where o."userId" = "User".id and o.status = 'DELIVERED')`);
  for (const u of users) await add(u.id, Number(s.birthdayPoints), 'Happy birthday', `birthday:${u.id}:${u.year}`);
  return users.length;
}
