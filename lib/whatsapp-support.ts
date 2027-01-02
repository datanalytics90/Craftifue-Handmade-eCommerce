// Automatic replies to shoppers who write to the store's WhatsApp number.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { ask, type Turn } from './assistant';
import { query } from './db';
import { allow } from './limit';
import { siteUrl } from './mail';
import { formatINR } from './money';
import { notifyAdmin } from './notify';
import { getSettings, SETTING_DEFAULTS } from './settings';
import { describeOrder, redact, trackingRequest, type OrderLine } from './tracking';
import { whatsappReady } from './whatsapp';

export const supportKeys = () => !!(process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN);

/** Meta signs every delivery with the app secret. */
export function signatureOk(body: string, header: string, secret = process.env.WHATSAPP_APP_SECRET): boolean {
  if (!secret) return false;
  const expected = Buffer.from(`sha256=${createHmac('sha256', secret).update(body).digest('hex')}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type Incoming = { id: string; from: string; text: string | null };

/** Messages sent to this store's number; delivery receipts and other numbers are ignored. */
export function incoming(payload: unknown, phoneId = process.env.WHATSAPP_PHONE_ID): Incoming[] {
  type Value = { metadata?: { phone_number_id?: string }; messages?: { id?: string; from?: string; type?: string; text?: { body?: string } }[] };
  const entries = (payload as { entry?: { changes?: { value?: Value }[] }[] })?.entry ?? [];
  return entries.flatMap((e) => e.changes ?? []).map((c) => c.value).filter((v) => v?.metadata?.phone_number_id === phoneId)
    .flatMap((v) => v!.messages ?? [])
    .filter((m) => m.id && /^\d{8,15}$/.test(m.from ?? ''))
    .map((m) => ({ id: m.id!, from: m.from!, text: m.type === 'text' ? String(m.text?.body ?? '').slice(0, 500) : null }));
}

export const wantsPerson = (text: string) => /\b(human|agent|real person|call me|talk to (someone|a person)|complaint|refund|damaged|broken|wrong item)\b/i.test(text);

async function send(to: string, body: string) {
  const res = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v23.0'}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: body.slice(0, 4000) } }),
  });
  if (!res.ok) console.error('WhatsApp reply failed', res.status, (await res.text()).slice(0, 300));
}

/** One private, stable conversation ID per phone number, so the number itself is not stored with questions. */
const sessionFor = (phone: string) => createHash('sha256').update(`${process.env.WHATSAPP_APP_SECRET}:${phone}`).digest('hex').slice(0, 36);

export async function handleMessage(m: Incoming): Promise<void> {
  const s = await getSettings();
  if (!whatsappReady() || s.whatsappEnabled !== 'true' || s.whatsappSupportEnabled !== 'true') return;
  // Meta repeats deliveries; each message is answered once.
  const first = await query(`insert into "WebhookEvent" (id, event) values ($1, 'whatsapp') on conflict do nothing returning id`, [`wa:${m.id}`]);
  if (!first.length) return;
  const session = sessionFor(m.from);
  if (!(await allow(`wa:${session}`, 15, 600))) return;
  const handOver = () => notifyAdmin('WhatsApp: a shopper needs a person', [['Number', `+${m.from}`], ['Message', m.text ?? '(a photo, voice note or file)']]);
  const told = s.whatsappHandoverText.trim() || SETTING_DEFAULTS.whatsappHandoverText!;
  const contact = s.supportEmail ? ` You can also email ${s.supportEmail}.` : '';

  if (m.text === null || wantsPerson(m.text)) {
    await handOver();
    return send(m.from, `${m.text === null ? 'I can only read typed messages here. ' : ''}${told}${contact}`);
  }

  if (trackingRequest([{ role: 'user', text: m.text }])) {
    // WhatsApp has proved who owns this number. Only status is shared: never the address or a link that shows it.
    const orders = await query<OrderLine>(`select number, status::text status, courier, "trackingNumber", "accessToken" from "Order"
      where right(regexp_replace(phone, '[^0-9]', '', 'g'), 10) = $1 order by "createdAt" desc limit 3`, [m.from.slice(-10)]);
    return send(m.from, orders.length ? `${orders.map(describeOrder).join('\n')}\n\nThe link in your order email shows full details.`
      : `I found no order for this number. Open the link in your order email, or sign in at ${siteUrl()}/account.${contact}`);
  }

  const past = await query<{ question: string; answer: string }>(`select question, answer from "AiQuestion" where session = $1
    and "createdAt" > (now() at time zone 'utc') - interval '1 day' order by "createdAt" desc limit 2`, [session]);
  const turns: Turn[] = [...past.reverse().flatMap((p): Turn[] => [{ role: 'user', text: p.question }, { role: 'assistant', text: p.answer }]), { role: 'user', text: redact(m.text) }];
  const reply = await ask(session, turns, null);
  const products = reply.picks.length ? await query<{ slug: string; name: string; price: number }>('select slug, name, price from "Product" where slug = any($1)', [reply.picks.map((p) => p.slug)]) : [];
  if (reply.handover) await handOver();
  await send(m.from, [reply.answer, ...products.map((p) => `${p.name}, ${formatINR(p.price)}\n${siteUrl()}/product/${p.slug}`),
    reply.handover ? `${told}${contact}` : ''].filter(Boolean).join('\n\n'));
}
