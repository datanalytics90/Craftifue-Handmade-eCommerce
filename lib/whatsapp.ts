import { randomUUID } from 'node:crypto';
import { query } from './db';
import { formatINR } from './money';
import { getSettings, SETTING_DEFAULTS } from './settings';
import { siteUrl } from './mail';

export const whatsappReady = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);

const WORDS: Record<string, string> = { CONFIRMED: 'is confirmed', PACKED: 'is packed', SHIPPED: 'has been dispatched', DELIVERED: 'has been delivered', CANCELLED: 'has been cancelled' };
/** Indian mobile numbers in the international form WhatsApp needs. */
export const waNumber = (phone: string) => { const d = phone.replace(/\D/g, ''); return d.length === 10 ? `91${d}` : d; };

/** The owner's wording from Settings, with {name}, {number}, {total}, {status} and {link} filled in. */
export function orderMessage(o: { number: string; status: string; total: number; accessToken: string; name: string }, template?: string): string {
  const values: Record<string, string> = { name: o.name, number: o.number, total: formatINR(o.total), status: WORDS[o.status] ?? 'has an update', link: `${siteUrl()}/order/${o.accessToken}` };
  return (template?.trim() || SETTING_DEFAULTS.whatsappOrderText!).replace(/\{(\w+)\}/g, (all, key: string) => values[key] ?? all);
}

/** Sends an approved template through the WhatsApp Cloud API. Only to shoppers who opted in, once per order and status. */
export async function sendOrderUpdate(orderId: string): Promise<void> {
  const s = await getSettings();
  if (!whatsappReady() || s.whatsappEnabled !== 'true' || s.whatsappAutoEnabled !== 'true') return;
  const [o] = await query<{ number: string; status: string; phone: string; total: number; accessToken: string; name: string; whatsappOptIn: boolean }>(
    `select number, status::text status, phone, total, "accessToken", shipping->>'name' name, "whatsappOptIn" from "Order" where id = $1`, [orderId]);
  if (!o?.whatsappOptIn || !WORDS[o.status]) return;
  const first = await query(`insert into "WhatsAppLog" (id, "orderId", kind, status) values ($1,$2,$3,'sending') on conflict ("orderId", kind) do nothing returning id`, [randomUUID(), orderId, o.status]);
  if (!first.length) return;
  let error = '';
  try {
    const res = await fetch(`https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v23.0'}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST', signal: AbortSignal.timeout(10_000),
      headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: waNumber(o.phone), type: 'template', template: {
        name: s.whatsappTemplate, language: { code: process.env.WHATSAPP_LANG || 'en' },
        components: [{ type: 'body', parameters: [o.name, o.number, WORDS[o.status], `${siteUrl()}/order/${o.accessToken}`].map((text) => ({ type: 'text', text })) }],
      } }),
    });
    if (!res.ok) error = `${res.status} ${(await res.text()).slice(0, 300)}`;
  } catch (e) {
    error = (e as Error).message;
  }
  await query('update "WhatsAppLog" set status = $3, error = $4 where "orderId" = $1 and kind = $2', [orderId, o.status, error ? 'failed' : 'sent', error]);
}
