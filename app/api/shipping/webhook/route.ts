// Courier tracking updates. The address deliberately leaves out the courier company's name.
import { after } from 'next/server';
import { hasDb } from '@/lib/db';
import { applyTracking, tokenOk } from '@/lib/shiprocket';

export async function POST(req: Request) {
  if (!hasDb() || !tokenOk(req.headers.get('x-api-key') ?? '')) return new Response('Rejected', { status: 401 });
  const body = await req.json().catch(() => null);
  const awb = String(body?.awb ?? '').trim(), status = String(body?.current_status ?? '').trim();
  // Always 200 for an authentic call, including the test call, so the webhook stays switched on.
  if (awb && status) after(() => applyTracking(awb, status).catch((e) => console.error('Tracking update failed', (e as Error).message)));
  return Response.json({ ok: true });
}
