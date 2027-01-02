import { currentCustomer } from '@/lib/auth';
import { hasDb, query } from '@/lib/db';

/** What a signed-in shopper bought before, for their own recommendations. */
export async function GET() {
  const user = hasDb() ? await currentCustomer() : null;
  const bought = user ? await query<{ slug: string }>(`select distinct p.slug from "Order" o join "OrderItem" i on i."orderId" = o.id join "Product" p on p.id = i."productId"
    where o."userId" = $1 and o.status not in ('CANCELLED','PENDING_PAYMENT') limit 30`, [user.id]) : [];
  return Response.json({ bought: bought.map((b) => b.slug) }, { headers: { 'cache-control': 'private, no-store' } });
}
