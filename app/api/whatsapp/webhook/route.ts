import { WHATSAPP_ON } from '@/lib/features';
import { after } from 'next/server';
import { hasDb } from '@/lib/db';
import { handleMessage, incoming, signatureOk } from '@/lib/whatsapp-support';

export const maxDuration = 60;

/** Meta calls this once to confirm the address belongs to us. */
export async function GET(req: Request) {
  if (!WHATSAPP_ON) return new Response('Not found', { status: 404 });
  const q = new URL(req.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === token) return new Response(q.get('hub.challenge') ?? '');
  return new Response('Rejected', { status: 403 });
}

export async function POST(req: Request) {
  if (!WHATSAPP_ON) return new Response('Not found', { status: 404 });
  const body = await req.text();
  if (!hasDb() || !signatureOk(body, req.headers.get('x-hub-signature-256') ?? '')) return new Response('Rejected', { status: 401 });
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return new Response('Bad request', { status: 400 }); }
  const messages = incoming(payload);
  // Meta wants a quick answer, so the replies are written after it.
  after(async () => { for (const m of messages) await handleMessage(m).catch((e) => console.error('WhatsApp message failed', (e as Error).message)); });
  return Response.json({ ok: true });
}
