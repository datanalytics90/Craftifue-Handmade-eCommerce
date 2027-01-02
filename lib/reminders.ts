import { tx } from './db';
import { sendMail, emailReady, siteUrl } from './mail';
import { formatINR } from './money';
import { getSettings } from './settings';

const MAX = 2;

/** Carts saved with consent get at most two reminders, a day apart. `id` sends one now (admin button). */
export async function sendCartReminders(id?: string): Promise<number> {
  const s = await getSettings();
  if (!emailReady() || (!id && s.cartReminderEnabled !== 'true')) return 0;
  const hours = Math.max(Number(s.cartReminderHours) || 4, 1);
  type Cart = { id: string; email: string; value: number; items: { name: string; qty: number }[] };
  // The rows stay locked until they are counted, so two runs cannot send the same reminder.
  const carts = await tx(async (db) => {
    const due = await db.query<Cart>(`select id, email, value, items from "AbandonedCart" where consent and not recovered and "remindCount" < ${MAX}
      and ($1 is not null and id = $1 or $1 is null and "updatedAt" < date_sub(utc_timestamp(3), interval $2 hour)
        and ("remindedAt" is null or "remindedAt" < date_sub(utc_timestamp(3), interval 20 hour)))
      limit 50 for update`, [id ?? null, hours]);
    for (const c of due) await db.exec('update "AbandonedCart" set "remindCount" = "remindCount" + 1, "remindedAt" = utc_timestamp(3) where id = $1', [c.id]);
    return due;
  });
  for (const c of carts) {
    await sendMail(c.email, 'Your Craftifue cart is waiting',
      `You saved these:\n\n${c.items.map((i) => `${i.qty} × ${i.name}`).join('\n')}\n\nTotal ${formatINR(c.value)}.\n\nFinish your order: ${siteUrl()}/shop\nNeed help? Reply to this email.\n\nTo stop these reminders, reply with STOP.`);
  }
  return carts.length;
}
