import { query } from './db';

export const ratio = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

/** Everything on the analytics page, for the last `days` days. Orders count unless cancelled or still unpaid. */
export async function metrics(days: number) {
  const since = `date_sub(utc_timestamp(3), interval $1 day)`;
  const live = `status not in ('CANCELLED','PENDING_PAYMENT')`;
  const one = async <T>(sql: string) => (await query<T>(sql, [days]))[0];
  const orders = await one<{ orders: number; revenue: number; customers: number; repeat: number }>(`
    with o as (select lower(email) e, total from "Order" where ${live} and "createdAt" >= ${since}),
    c as (select lower(email) e, count(*) n from "Order" where ${live} group by 1)
    select count(*) orders, coalesce(sum(total), 0) revenue, count(distinct o.e) customers,
      count(distinct case when c.n > 1 then o.e end) "repeat" from o join c on c.e = o.e`);
  const sessions = await one<Record<'all' | 'viewed' | 'carted' | 'checkout' | 'bought' | 'searched' | 'searchClicked' | 'ai' | 'aiBought', number>>(`
    with s as (select session, max(type = 'product_view') v, max(type = 'add_to_cart') c, max(type = 'checkout_start') k, max(type = 'purchase') b,
      max(type = 'search') q, max(type = 'search_click') qc, max(type = 'ai_open') a from "Event" where "createdAt" >= ${since} group by session)
    select count(*) "all", count(case when v then 1 end) viewed, count(case when v and c then 1 end) carted, count(case when k then 1 end) checkout,
      count(case when b then 1 end) bought, count(case when q then 1 end) searched, count(case when q and qc then 1 end) "searchClicked",
      count(case when a then 1 end) ai, count(case when a and b then 1 end) "aiBought" from s`);
  const carts = await one<{ saved: number; recovered: number; reminded: number; value: number }>(`select count(*) saved, count(case when recovered then 1 end) recovered,
    count(case when "remindCount" > 0 then 1 end) reminded, coalesce(sum(case when not recovered then value end), 0) value from "AbandonedCart" where "updatedAt" >= ${since}`);
  const ai = await one<{ asked: number; answered: number; checked: number; correct: number }>(`select count(*) asked, count(case when answered then 1 end) answered,
    count(correct) checked, count(case when correct then 1 end) correct from "AiQuestion" where "createdAt" >= ${since}`);
  const support = await one<{ messages: number; handled: number; hours: number | null }>(`select count(*) messages, count("handledAt") handled,
    round(avg(timestampdiff(second, "createdAt", "handledAt")) / 3600, 1) hours from "ContactMessage" where "createdAt" >= ${since}`);
  const products = await query<{ name: string; views: number; carts: number; units: number; revenue: number }>(`
    select p.name, coalesce(e.views, 0) views, coalesce(e.carts, 0) carts, coalesce(s.units, 0) units, coalesce(s.revenue, 0) revenue from "Product" p
    left join (select "productId", count(case when type = 'product_view' then 1 end) views, count(case when type = 'add_to_cart' then 1 end) carts from "Event" where "createdAt" >= ${since} group by "productId") e on e."productId" = p.id
    left join (select i."productId", sum(i.quantity) units, sum(i.price * i.quantity) revenue from "OrderItem" i join "Order" o on o.id = i."orderId" and o.${live} and o."createdAt" >= ${since} group by i."productId") s on s."productId" = p.id
    where e.views > 0 or e.carts > 0 or s.units > 0 order by revenue desc, views desc limit 20`, [days]);
  return { orders, sessions, carts, ai, support, products };
}
