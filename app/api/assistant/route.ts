import { WHATSAPP_ON } from '@/lib/features';
import { headers } from 'next/headers';
import { aiReady, ask, type Photo, type Turn } from '@/lib/assistant';
import { currentCustomer } from '@/lib/auth';
import { trackingRequest, trackReply } from '@/lib/tracking';
import { hasDb } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { imageType } from '@/lib/media';
import { getSettings } from '@/lib/settings';

export const maxDuration = 60;

/** What the store has switched on. */
export async function GET() {
  const s = await getSettings();
  const on = hasDb() && s.aiAssistantEnabled === 'true';
  return Response.json({
    assistant: on, photo: on && aiReady() && s.visualSearchEnabled === 'true',
    picks: s.recommendationsEnabled === 'true', whatsapp: WHATSAPP_ON ? s.whatsapp : '',
  }, { headers: { 'cache-control': 'public, max-age=60' } });
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  const s = await getSettings();
  if (!hasDb() || s.aiAssistantEnabled !== 'true') return fail('The assistant is not available.', 404);
  if (Number(request.headers.get('content-length') ?? 0) > 3_000_000) return fail('That photo is too large.', 413);
  const body = await request.json().catch(() => null);
  const session = String(body?.session ?? '');
  const turns: Turn[] = (Array.isArray(body?.turns) ? body.turns : []).slice(-6)
    .map((t: Turn) => ({ role: t?.role === 'assistant' ? 'assistant' : 'user', text: String(t?.text ?? '').slice(0, 500) }));
  if (turns[0]?.role === 'assistant') turns.shift();
  let photo: Photo | null = null;
  if (typeof body?.photo === 'string' && s.visualSearchEnabled === 'true') {
    const type = imageType(Buffer.from(body.photo.slice(0, 64), 'base64'));
    if (!type || body.photo.length > 2_800_000) return fail('Send a JPEG, PNG or WebP photo.', 400);
    photo = { data: body.photo, type: type.mime as Photo['type'] };
  }
  const last = turns.at(-1);
  if (!/^[0-9a-f-]{36}$/.test(session) || last?.role !== 'user' || (!last.text.trim() && !photo)) return fail('Type a question.', 400);
  if (!(await allow(`assistant:${clientIp(await headers())}`, 20, 600))) return fail('Too many questions in a short time. Try again in a few minutes.', 429);
  const order = photo ? null : trackingRequest(turns);
  if (order) {
    if (order.number && order.email && !(await allow(`track:${clientIp(await headers())}`, 20, 900))) return fail('Too many tries. Wait 15 minutes.', 429);
    return Response.json(await trackReply(order, (await currentCustomer())?.id ?? null, session, last.text));
  }
  return Response.json(await ask(session, turns, photo));
}
