import { query } from './db';
import { sendMail, emailReady, siteUrl } from './mail';
import { formatINR } from './money';
import { getSettings } from './settings';

const MAX = 2;

/** Carts saved with consent get at most two reminders, a day apart. `id` sends one now (admin button). */
export async function sendCartReminders(id?: string): Promise<number> {
  const s = await getSettings();
  if (!emailReady() || (!id && s.cartReminderEnabled !== 'true')) return 0;
  const hours = Math.max(Number(s.cartReminderHours) || 4, 1);
  const carts = await query<{ id: string; email: string; value: number; items: { name: string; qty: number }[] }>(`
    update "AbandonedCart" set "remindCount" = "remindCount" + 1, "remindedAt" = (now() at time zone 'utc')
    where id in (select id from "AbandonedCart" where consent and not recovered and "remindCount" < ${MAX}
      and ($1::text is not null and id = $1 or $1::text is null and "updatedAt" < (now() at time zone 'utc') - make_interval(hours => $2)
        and ("remindedAt" is null or "remindedAt" < (now() at time zone 'utc') - interval '20 hours'))
      limit 50)
    returning id, email, value, items`, [id ?? null, hours]);
  for (const c of carts) {
    await sendMail(c.email, 'Your Craftifue cart is waiting',
      `You saved these:\n\n${c.items.map((i) => `${i.qty} × ${i.name}`).join('\n')}\n\nTotal ${formatINR(c.value)}.\n\nFinish your order: ${siteUrl()}/shop\nNeed help? Reply to this email.\n\nTo stop these reminders, reply with STOP.`);
  }
  return carts.length;
}
