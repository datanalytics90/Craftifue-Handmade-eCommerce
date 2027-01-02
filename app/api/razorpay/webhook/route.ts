import { after } from 'next/server';
import { exec, hasDb, query } from '@/lib/db';
import { notifyOrder } from '@/lib/notify';
import { markPaid } from '@/lib/orders';
import { webhookSignatureOk } from '@/lib/razorpay';
import { sendOrderUpdate } from '@/lib/whatsapp';

/** Razorpay calls this even if the shopper closes the tab, so a paid order is never lost. */
export async function POST(req: Request) {
  const body = await req.text();
  if (!hasDb() || !webhookSignatureOk(body, req.headers.get('x-razorpay-signature') ?? '')) return new Response('Rejected', { status: 400 });
  const id = req.headers.get('x-razorpay-event-id') ?? '';
  if (id && (await query('select 1 from "WebhookEvent" where id = $1', [id])).length) return Response.json({ ok: true });
  const data = JSON.parse(body);
  const payment = data.payload?.payment?.entity;
  if ((data.event === 'payment.captured' || data.event === 'order.paid') && payment?.order_id) {
    if (await markPaid(payment.order_id, payment.id, payment.amount, payment.method)) after(async () => {
      await notifyOrder('razorpayOrderId', payment.order_id);
      const [o] = await query<{ id: string }>('select id from "Order" where "razorpayOrderId" = $1', [payment.order_id]);
      if (o) await sendOrderUpdate(o.id);
    });
  }
  // Recorded only after the work succeeds, so a failure is retried by Razorpay.
  if (id) await exec('insert into "WebhookEvent" (id, event) values ($1, $2) on duplicate key update id = id', [id, String(data.event)]);
  return Response.json({ ok: true });
}
