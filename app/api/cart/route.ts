import { after } from 'next/server';
import { saveCart } from '@/lib/carts';
import { hasDb } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';
import { getCatalog } from '@/lib/store';
import { siteUrl } from '@/lib/mail';

export async function POST(req: Request) {
  if (!hasDb()) return Response.json({ ok: false, error: 'Saving carts is not switched on yet.' }, { status: 503 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ ok: false, error: 'Bad request.' }, { status: 400 });
  if (!(await allow(`cart:${clientIp(req.headers)}`, 20, 600))) return Response.json({ ok: false, error: 'Too many tries. Please wait a few minutes.' }, { status: 429 });
  const result = await saveCart(body, await getCatalog());
  if (result.ok) {
    const email = String(body.email).trim().toLowerCase();
    after(() => notifyAdmin('Cart saved by a shopper', [['Email', email], ['Manage', `${siteUrl()}/admin/carts`]], email));
  }
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
