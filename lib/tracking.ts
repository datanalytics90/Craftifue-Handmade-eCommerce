// Order status inside the assistant. Answered by the store itself: nothing here is sent to an AI provider.
import { randomUUID } from 'node:crypto';
import { query } from './db';

const NUMBER = /\bCF\d{4}-\d{6}\b/i;
const EMAIL = /[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}/i;
const ASKS = /\bCF\d{4}-\d{6}\b|\btrack(ing)?\b.{0,30}\b(order|parcel)\b|\border status\b|\b(where|when|status)\b.{0,30}\bmy (order|parcel|package)\b|\bmy (order|parcel|package)\b.{0,30}\b(status|where|shipped|arriv|deliver|reach)/i;

export const redact = (text: string) => text.replace(new RegExp(EMAIL, 'gi'), '[email]');

/** Null when the conversation is not about an order. Otherwise the order number and email typed so far. */
export function trackingRequest(turns: { role: string; text: string }[]): { number?: string; email?: string } | null {
  const mine = turns.filter((t) => t.role === 'user').map((t) => t.text);
  const last = mine.at(-1) ?? '';
  // A reply that only gives the details we asked for still counts.
  const givesDetails = (NUMBER.test(last) || EMAIL.test(last)) && mine.slice(0, -1).some((t) => ASKS.test(t));
  if (!ASKS.test(last) && !givesDetails) return null;
  const all = [...mine].reverse().join(' \n ');
  return { number: all.match(NUMBER)?.[0].toUpperCase(), email: all.match(EMAIL)?.[0].toLowerCase() };
}

const STATUS: Record<string, string> = {
  PENDING_PAYMENT: 'is waiting for payment', CONFIRMED: 'is confirmed', PROCESSING: 'is being prepared', PACKED: 'is packed',
  SHIPPED: 'is on its way', DELIVERED: 'has been delivered', CANCELLED: 'was cancelled', RETURNED: 'was returned',
};
export type OrderLine = { number: string; status: string; courier: string; trackingNumber: string; accessToken: string };
export const describeOrder = (o: OrderLine) =>
  `Order ${o.number} ${STATUS[o.status] ?? 'is in progress'}.${(o.status === 'PACKED' || o.status === 'SHIPPED') && o.trackingNumber ? ` ${o.courier} tracking number: ${o.trackingNumber}.` : ''}`;

const FIELDS = 'number, status::text status, courier, "trackingNumber", "accessToken"';
export type TrackReply = { answer: string; picks: []; handover: boolean; mode: 'finder'; links: { href: string; label: string }[] };

export async function trackReply(request: { number?: string; email?: string }, userId: string | null, session: string, question: string): Promise<TrackReply> {
  let orders: OrderLine[] = [];
  let answer = '';
  let handover = false;
  if (request.number && request.email) {
    orders = await query<OrderLine>(`select ${FIELDS} from "Order" where upper(number) = $1 and lower(email) = $2`, [request.number, request.email]);
    if (!orders.length) { answer = 'No order matches that number and email. Check both and try again.'; handover = true; }
  } else if (userId) {
    orders = await query<OrderLine>(`select ${FIELDS} from "Order" where "userId" = $1 and ($2::text is null or upper(number) = $2) order by "createdAt" desc limit 3`, [userId, request.number ?? null]);
    if (!orders.length) { answer = 'I could not find an order on your account. If you ordered as a guest, send the order number and the email you used.'; handover = true; }
  } else {
    answer = `Please send ${request.number ? 'the email used for that order' : request.email ? 'your order number (it looks like CF2701-123456)' : 'your order number (it looks like CF2701-123456) and the email you used'}.`;
  }
  answer ||= orders.map(describeOrder).join('\n');
  await query('insert into "AiQuestion" (id, session, question, answer, mode, answered) values ($1,$2,$3,$4,$5,$6)',
    [randomUUID(), session, redact(question), orders.length ? 'Order status shown.' : answer, 'finder', !handover]);
  return { answer, picks: [], handover, mode: 'finder', links: orders.map((o) => ({ href: `/order/${o.accessToken}`, label: `View order ${o.number}` })) };
}
