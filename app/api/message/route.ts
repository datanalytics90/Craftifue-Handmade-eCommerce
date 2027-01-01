import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';
import { validateContact, validateCustom } from '@/lib/validate';

export async function POST(req: Request) {
  if (!hasDb()) return Response.json({ ok: false }, { status: 503 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object') return Response.json({ ok: false }, { status: 400 });
  const v = Object.fromEntries(Object.entries(body.values ?? {}).map(([k, x]) => [k, String(x).slice(0, 2000)]));
  const custom = body.kind === 'custom';
  if (Object.keys((custom ? validateCustom : validateContact)(v)).length) return Response.json({ ok: false }, { status: 400 });
  if (!(await allow(`msg:${clientIp(req.headers)}`, 5, 600))) return Response.json({ ok: false }, { status: 429 });
  const text = custom
    ? ['CUSTOM ORDER', `Item: ${v.productType}`, v.details, v.dimensions && `Size: ${v.dimensions}`, v.colour && `Colour: ${v.colour}`, v.budget && `Budget: ₹${v.budget}`, v.date && `Needed by: ${v.date}`].filter(Boolean).join('\n')
    : v.message;
  await query('insert into "ContactMessage" (id, name, email, phone, message) values ($1, $2, $3, $4, $5)',
    [randomUUID(), v.name, v.email, v.phone ?? '', text]);
  after(() => notifyAdmin(`${custom ? 'Custom order request' : 'Contact message'} from ${v.name}`,
    [['Name', v.name], ['Email', v.email], ['Phone', v.phone], ['Message', `\n${text}`]], v.email));
  return Response.json({ ok: true });
}
