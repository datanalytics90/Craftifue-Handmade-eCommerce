import { query } from './db';
import { allow } from './limit';
import { emailReady, sendMail, siteUrl } from './mail';
import { formatINR } from './money';

export const adminEmail = () => process.env.NOTIFY_EMAIL || 'admin@craftifue.store';

/** Tells the store owner about a form submission. Empty fields are left out. */
export function notifyAdmin(subject: string, fields: [string, unknown][], replyTo?: string) {
  const body = fields.filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${k}: ${v}`).join('\n');
  // A subject is one line: line breaks typed into a form never reach the header.
  return sendMail(adminEmail(), subject.replace(/\s+/g, ' ').slice(0, 150), body, replyTo);
}

/** One notice per order, however often the payment is confirmed. */
export async function notifyOrder(by: 'accessToken' | 'razorpayOrderId', value: string) {
  if (!emailReady()) return;
  const [o] = await query<{ number: string; email: string; total: number; paymentMethod: string; paymentStatus: string; shipping: Record<string, string> }>(
    `select number, email, total, "paymentMethod"::text "paymentMethod", "paymentStatus"::text "paymentStatus", shipping from "Order" where "${by}" = $1 and status <> 'PENDING_PAYMENT'`, [value]);
  if (!o || !(await allow(`order-mail:${o.number}`, 1, 30 * 86400))) return;
  const s = o.shipping;
  await notifyAdmin(`New order ${o.number}: ${formatINR(o.total)}`, [
    ['Order', o.number], ['Total', formatINR(o.total)], ['Payment', `${o.paymentMethod} (${o.paymentStatus})`],
    ['Name', s.name], ['Email', o.email], ['Phone', s.phone],
    ['Address', [s.line1, s.line2, s.landmark, s.city, s.state, s.pincode].filter(Boolean).join(', ')],
    ['Manage', `${siteUrl()}/admin/orders`],
  ], o.email);
}
