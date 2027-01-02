import { query } from './db';
import { REMINDED_NOTE } from './orders';

export const ratio = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Everything on the analytics page, for the last `days` days. Orders count unless cancelled or still unpaid. */
export async function metrics(days: number) {
  const since = `(now() at time zone 'utc') - make_interval(days => $1)`;
  const live = `status not in ('CANCELLED','PENDING_PAYMENT')`;
  const one = async <T>(sql: string) => (await query<T>(sql, [days]))[0];
  const orders = await one<{ orders: number; revenue: number; customers: number; repeat: number }>(`
    with o as (select lower(email) e, total from "Order" where ${live} and "createdAt" >= ${since}),
    c as (select lower(email) e, count(*) n from "Order" where ${live} group by 1)
    select count(*)::int orders, coalesce(sum(total), 0)::float8 revenue, count(distinct o.e)::int customers,
      count(distinct o.e) filter (where c.n > 1)::int repeat from o join c using (e)`);
  const sessions = await one<Record<'all' | 'viewed' | 'carted' | 'checkout' | 'bought' | 'searched' | 'searchClicked' | 'ai' | 'aiBought', number>>(`
    with s as (select session, bool_or(type = 'product_view') v, bool_or(type = 'add_to_cart') c, bool_or(type = 'checkout_start') k, bool_or(type = 'purchase') b,
      bool_or(type = 'search') q, bool_or(type = 'search_click') qc, bool_or(type = 'ai_open') a from "Event" where "createdAt" >= ${since} group by 1)
    select count(*)::int "all", count(*) filter (where v)::int viewed, count(*) filter (where v and c)::int carted, count(*) filter (where k)::int checkout,
      count(*) filter (where b)::int bought, count(*) filter (where q)::int searched, count(*) filter (where q and qc)::int "searchClicked",
      count(*) filter (where a)::int ai, count(*) filter (where a and b)::int "aiBought" from s`);
  const carts = await one<{ saved: number; recovered: number; reminded: number; value: number }>(`select count(*)::int saved, count(*) filter (where recovered)::int recovered,
    count(*) filter (where "remindCount" > 0)::int reminded, coalesce(sum(value) filter (where not recovered), 0)::float8 value from "AbandonedCart" where "updatedAt" >= ${since}`);
  const reminders = (await query<{ orders: number; revenue: number }>(`select count(*)::int orders, coalesce(sum(total), 0)::float8 revenue from "Order" o
    where ${live} and "createdAt" >= ${since} and exists (select 1 from "OrderEvent" e where e."orderId" = o.id and e.note = $2)`, [days, REMINDED_NOTE]))[0];
  const ai = await one<{ asked: number; answered: number; checked: number; correct: number }>(`select count(*)::int asked, count(*) filter (where answered)::int answered,
    count(correct)::int checked, count(*) filter (where correct)::int correct from "AiQuestion" where "createdAt" >= ${since}`);
  const support = await one<{ messages: number; handled: number; hours: number | null }>(`select count(*)::int messages, count("handledAt")::int handled,
    round((extract(epoch from avg("handledAt" - "createdAt")) / 3600)::numeric, 1)::float8 hours from "ContactMessage" where "createdAt" >= ${since}`);
  const products = await query<{ name: string; views: number; carts: number; units: number; revenue: number }>(`
    select p.name, coalesce(e.views, 0)::int views, coalesce(e.carts, 0)::int carts, coalesce(s.units, 0)::int units, coalesce(s.revenue, 0)::float8 revenue from "Product" p
    left join (select "productId", count(*) filter (where type = 'product_view') views, count(*) filter (where type = 'add_to_cart') carts from "Event" where "createdAt" >= ${since} group by 1) e on e."productId" = p.id
    left join (select i."productId", sum(i.quantity) units, sum(i.price * i.quantity) revenue from "OrderItem" i join "Order" o on o.id = i."orderId" and o.${live} and o."createdAt" >= ${since} group by 1) s on s."productId" = p.id
    where e.views > 0 or e.carts > 0 or s.units > 0 order by revenue desc, views desc limit 20`, [days]);
  return { orders, sessions, carts, reminders, ai, support, products };
}
