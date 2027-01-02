import { headers } from 'next/headers';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';

const TYPES = ['product_view', 'add_to_cart', 'checkout_start', 'purchase', 'search', 'search_click', 'ai_open', 'ai_click', 'compare'];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const session = String(body?.session ?? '');
  if (!hasDb() || !TYPES.includes(body?.type) || !/^[0-9a-f-]{36}$/.test(session)) return new Response(null, { status: 204 });
  if (!(await allow(`event:${clientIp(await headers())}`, 300, 600))) return new Response(null, { status: 204 });
  await query(`insert into "Event" (type, session, "productId", value) values ($1, $2, (select id from "Product" where slug = $3), $4)`,
    [body.type, session, String(body.slug ?? '').slice(0, 200), String(body.value ?? '').slice(0, 100)]);
  return new Response(null, { status: 204 });
}
