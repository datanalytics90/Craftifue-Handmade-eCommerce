import { query } from './db';

// Orders count unless cancelled or still unpaid, the same rule as the Analytics page.
const LIVE = `status not in ('CANCELLED','PENDING_PAYMENT')`;
// createdAt is stored as UTC; a day on the dashboard is a day in India.
const DAY = `(("createdAt" at time zone 'utc') at time zone 'Asia/Kolkata')::date`;
const TODAY = `(now() at time zone 'Asia/Kolkata')::date`;

/** Percent change, or null when there is nothing to compare with. */
export const change = (current: number, previous: number) => (previous > 0 ? Math.round(((current - previous) / previous) * 100) : null);

/** One entry per day, oldest first, with zero for days that had no orders. `today` is YYYY-MM-DD. */
export function fillDays(rows: { day: string; orders: number; value: number }[], days: number, today: string) {
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(end - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return byDay.get(day) ?? { day, orders: 0, value: 0 };
  });
}

export async function dashboard(days: number) {
  const [totals] = await query<Record<'value' | 'orders' | 'prevValue' | 'prevOrders' | 'todayValue' | 'todayOrders' | 'cod' | 'online', number> & { today: string }>(
    `with o as (select total, "paymentMethod"::text m, ${DAY} d from "Order" where ${LIVE})
     select to_char(${TODAY}, 'YYYY-MM-DD') today,
       coalesce(sum(total) filter (where d > ${TODAY} - $1::int), 0)::float8 value,
       count(*) filter (where d > ${TODAY} - $1::int)::int orders,
       coalesce(sum(total) filter (where d > ${TODAY} - 2 * $1::int and d <= ${TODAY} - $1::int), 0)::float8 "prevValue",
       count(*) filter (where d > ${TODAY} - 2 * $1::int and d <= ${TODAY} - $1::int)::int "prevOrders",
       coalesce(sum(total) filter (where d = ${TODAY}), 0)::float8 "todayValue",
       count(*) filter (where d = ${TODAY})::int "todayOrders",
       count(*) filter (where d > ${TODAY} - $1::int and m = 'COD')::int cod,
       count(*) filter (where d > ${TODAY} - $1::int and m <> 'COD')::int online
     from o`, [days]);
  const daily = await query<{ day: string; orders: number; value: number }>(
    `select to_char(${DAY}, 'YYYY-MM-DD') "day", count(*)::int orders, coalesce(sum(total), 0)::float8 value
     from "Order" where ${LIVE} and ${DAY} > ${TODAY} - $1::int group by 1`, [days]);
  const statuses = await query<{ status: string; n: number }>(
    `select status::text status, count(*)::int n from "Order" group by status order by status`);
  const top = await query<{ name: string; units: number; value: number }>(
    `select i.name, sum(i.quantity)::int units, sum(i.price * i.quantity)::float8 value from "OrderItem" i
     join "Order" o on o.id = i."orderId" where o.${LIVE} and ((o."createdAt" at time zone 'utc') at time zone 'Asia/Kolkata')::date > ${TODAY} - $1::int
     group by i.name order by value desc limit 5`, [days]);
  const recent = await query<{ id: string; number: string; email: string; total: number; status: string; createdAt: Date }>(
    `select id, number, email, total, status::text, "createdAt" from "Order" order by "createdAt" desc limit 6`);
  const low = await query<{ id: string; name: string; stock: number }>('select id, name, stock from "Product" where active and stock <= 5 order by stock, name limit 8');
  const [counts] = await query<Record<'products' | 'lowStock' | 'customers' | 'newCustomers' | 'subscribers' | 'carts' | 'cartValue' | 'paid' | 'messages' | 'returns' | 'reviews' | 'questions' | 'refunds', number>>(
    `select
      (select count(*) from "Product" where active)::int products,
      (select count(*) from "Product" where active and stock <= 5)::int "lowStock",
      (select count(*) from "User" where role::text = 'CUSTOMER')::int customers,
      (select count(*) from "User" where role::text = 'CUSTOMER' and ${DAY} > ${TODAY} - $1::int)::int "newCustomers",
      (select count(*) from "Subscriber" where active)::int subscribers,
      (select count(*) from "AbandonedCart" where not recovered)::int carts,
      (select coalesce(sum(value), 0) from "AbandonedCart" where not recovered)::float8 "cartValue",
      (select coalesce(sum(total), 0) from "Order" where "paymentStatus" = 'PAID')::float8 paid,
      (select count(*) from "ContactMessage" where not handled)::int messages,
      (select count(*) from "ReturnRequest" where status::text = 'REQUESTED')::int returns,
      (select count(*) from "Review" where status::text = 'PENDING' and not sample)::int reviews,
      (select count(*) from "AiQuestion" where not answered)::int questions,
      (select count(*) from "Order" where status::text = 'CANCELLED' and "paymentStatus" = 'PAID')::int refunds`, [days]);
  return { totals: totals!, daily: fillDays(daily, days, totals!.today), statuses, top, recent, low, counts: counts! };
}
