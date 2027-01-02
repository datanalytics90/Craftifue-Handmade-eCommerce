import { randomUUID } from 'node:crypto';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { getSettings } from '@/lib/settings';

export async function POST(req: Request) {
  if (!hasDb() || (await getSettings()).stockAlertsEnabled !== 'true') return Response.json({ ok: false }, { status: 503 });
  const body = await req.json().catch(() => null);
  const email = String(body?.email ?? '').trim().toLowerCase().slice(0, 200), slug = String(body?.slug ?? '').slice(0, 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ ok: false }, { status: 400 });
  if (!(await allow(`stock:${clientIp(req.headers)}`, 10, 600))) return Response.json({ ok: false }, { status: 429 });
  await query('insert into "StockAlert" (id, slug, email) select $1, slug, $3 from "Product" where slug = $2 and active on conflict do nothing', [randomUUID(), slug, email]);
  return Response.json({ ok: true });
}
