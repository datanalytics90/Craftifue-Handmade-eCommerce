import { createHmac, timingSafeEqual } from 'node:crypto';

export const razorpayReady = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
export const razorpayKeyId = () => process.env.RAZORPAY_KEY_ID ?? '';

/** Returns null when Razorpay cannot be reached, so the order can still be kept and retried. */
export async function createPaymentOrder(amount: number, receipt: string): Promise<string | null> {
  const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${process.env.RAZORPAY_API_URL || 'https://api.razorpay.com'}/v1/orders`, {
        method: 'POST', signal: AbortSignal.timeout(8000),
        headers: { authorization: `Basic ${auth}`, 'content-type': 'application/json' },
        body: JSON.stringify({ amount, currency: 'INR', receipt }),
      });
      if (res.ok) return (await res.json()).id;
      console.error('Razorpay order failed', res.status);
      if (res.status < 500) return null;
    } catch (e) {
      console.error('Razorpay unreachable', e);
    }
  }
  return null;
}

function matches(data: string, secret: string, signature: string) {
  const want = createHmac('sha256', secret).update(data).digest('hex');
  return signature.length === want.length && timingSafeEqual(Buffer.from(signature), Buffer.from(want));
}
export const paymentSignatureOk = (orderId: string, paymentId: string, signature: string) =>
  razorpayReady() && matches(`${orderId}|${paymentId}`, process.env.RAZORPAY_KEY_SECRET!, signature);
export const webhookSignatureOk = (body: string, signature: string) =>
  !!process.env.RAZORPAY_WEBHOOK_SECRET && matches(body, process.env.RAZORPAY_WEBHOOK_SECRET, signature);
