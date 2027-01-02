import { randomBytes, randomUUID } from 'node:crypto';
import { exec, query, tx } from './db';
import { getSettings, type Settings } from './settings';

const BONUS = { Silver: 0, Gold: 10, Platinum: 20 } as const;
export type Tier = keyof typeof BONUS;

export const tierFor = (earned: number, s: Settings): Tier =>
  earned >= Number(s.platinumAt) ? 'Platinum' : earned >= Number(s.goldAt) ? 'Gold' : 'Silver';

/** Points for money spent on goods, with the member's tier bonus. */
export const pointsFor = (spentPaise: number, tier: Tier, s: Settings) =>
  Math.floor((Math.max(spentPaise, 0) / 10000) * Number(s.pointsPer100) * (1 + BONUS[tier] / 100));

/** `ref` is unique, so the same event can never add points twice. */
const add = (userId: string, points: number, reason: string, ref: string) =>
  exec('insert into "LoyaltyEntry" (id, "userId", points, reason, ref) values ($1,$2,$3,$4,$5) on duplicate key update id = id', [randomUUID(), userId, points, reason, ref]);

export async function account(userId: string) {
  const [row] = await query<{ balance: number; earned: number }>(`select coalesce(sum(points), 0) balance,
    coalesce(sum(case when points > 0 then points end), 0) earned from "LoyaltyEntry" where "userId" = $1`, [userId]);
  return { ...row, tier: tierFor(row.earned, await getSettings()) };
}

/** Call after any order status change. */
export async function orderPoints(orderId: string) {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return;
  const [o] = await query<{ userId: string | null; number: string; status: string; spent: number }>(
    'select "userId", number, status, (subtotal - discount) spent from "Order" where id = $1', [orderId]);
  if (!o?.userId) return;
  if (o.status === 'DELIVERED') {
    await add(o.userId, pointsFor(o.spent, (await account(o.userId)).tier, s), `Order ${o.number}`, `order:${orderId}`);
    const [u] = await query<{ referredBy: string | null }>('select "referredBy" from "User" where id = $1', [o.userId]);
    if (u?.referredBy) {
      await add(o.userId, Number(s.referralPoints), 'Joined through a friend', `referred:${o.userId}`);
      await add(u.referredBy, Number(s.referralPoints), 'A friend placed their first order', `referrer:${o.userId}`);
    }
  } else if (o.status === 'RETURNED') {
    await exec(`insert into "LoyaltyEntry" (id, "userId", points, reason, ref)
      select * from (select $1 as id, "userId", -points as points, 'Order returned' as reason, $3 as ref from "LoyaltyEntry" where ref = $2) as taken
      on duplicate key update id = "LoyaltyEntry".id`, [randomUUID(), `order:${orderId}`, `return:${orderId}`]);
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
    await c.query('select id from "User" where id = $1 for update', [user.id]);
    const [b] = await c.query<{ n: number }>('select coalesce(sum(points), 0) n from "LoyaltyEntry" where "userId" = $1', [user.id]);
    if (b.n < points) return { error: 'You do not have that many points.' };
    await c.exec(`insert into "Coupon" (id, code, description, type, value, "minSubtotal", "usageLimit", "ownerEmail", "endsAt")
      values ($1,$2,'Reward points','FLAT',$3,$3,1,$4, date_add(utc_timestamp(3), interval 90 day))`, [randomUUID(), code, value, user.email.toLowerCase()]);
    await c.exec('insert into "LoyaltyEntry" (id, "userId", points, reason, ref) values ($1,$2,$3,$4,$5)', [randomUUID(), user.id, -points, `Coupon ${code}`, `redeem:${code}`]);
    return { code };
  });
}

export async function referralCode(userId: string): Promise<string> {
  await exec('update "User" set "referralCode" = coalesce("referralCode", $2) where id = $1', [userId, randomBytes(5).toString('hex')]);
  const [u] = await query<{ referralCode: string }>('select "referralCode" from "User" where id = $1', [userId]);
  return u.referralCode;
}

/** Once a year, on the saved birthday, for customers who have received an order (so empty accounts cannot collect points). */
export async function birthdayPoints(): Promise<number> {
  const s = await getSettings();
  if (s.loyaltyEnabled !== 'true') return 0;
  // India has no daylight saving, so its date is UTC plus 330 minutes.
  const today = 'date_add(utc_timestamp(), interval 330 minute)';
  const users = await query<{ id: string; year: number }>(`select id, year(${today}) "year" from "User"
    where date_format(birthday, '%m-%d') = date_format(${today}, '%m-%d') and not blocked
    and exists (select 1 from "Order" o where o."userId" = "User".id and o.status = 'DELIVERED')`);
  for (const u of users) await add(u.id, Number(s.birthdayPoints), 'Happy birthday', `birthday:${u.id}:${u.year}`);
  return users.length;
}
