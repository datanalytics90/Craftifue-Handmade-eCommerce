'use server';
import { KEY } from '@/lib/media';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { currentCustomer } from '@/lib/auth';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';
import { sendMail, siteUrl } from '@/lib/mail';
import { formatINR } from '@/lib/money';
import { notifyAdmin, notifyOrder } from '@/lib/notify';
import { changeStatus, createOrder, markPaid, OrderError, quote, switchToCod, type CartLine, type Quote, type Shipping } from '@/lib/orders';
import { sendOrderUpdate } from '@/lib/whatsapp';
import { getSettings } from '@/lib/settings';
import { createPaymentOrder, paymentSignatureOk, razorpayKeyId, razorpayReady } from '@/lib/razorpay';

export type PayDetails = { key: string; orderId: string; amount: number; email: string; phone: string; name: string };
export type PlaceResult = { error: string } | { token: string; number: string; pay: PayDetails | null };
type Method = 'RAZORPAY' | 'COD';

const text = (x: unknown, max = 200) => String(x ?? '').trim().slice(0, max);
const method = (x: unknown): Method => (x === 'COD' ? 'COD' : 'RAZORPAY');
const limited = async (name: string, max: number) => !(await allow(`${name}:${clientIp(await headers())}`, max, 900));

export async function getQuote(cart: CartLine[], coupon: string, pincode: string, pay: string, gift = false): Promise<(Quote & { online: boolean }) | null> {
  if (!hasDb() || (await limited('quote', 200))) return null;
  const user = await currentCustomer();
  return { ...(await quote(cart, { coupon: text(coupon, 40), pincode: text(pincode, 6), method: method(pay), email: user?.email, userId: user?.id, gift: gift === true })), online: razorpayReady() };
}

/** Creates the Razorpay side of an order. Null when Razorpay cannot be reached. */
async function payDetails(orderId: string): Promise<PayDetails | null> {
  const [o] = await query<{ number: string; total: number; email: string; phone: string; shipping: Shipping; razorpayOrderId: string | null }>(
    `select number, total, email, phone, shipping, "razorpayOrderId" from "Order" where id = $1 and status = 'PENDING_PAYMENT'`, [orderId]);
  if (!o || !razorpayReady()) return null;
  let rzp = o.razorpayOrderId;
  if (!rzp) {
    rzp = await createPaymentOrder(o.total, o.number);
    if (!rzp) return null;
    await query('update "Order" set "razorpayOrderId" = $2 where id = $1', [orderId, rzp]);
  }
  return { key: razorpayKeyId(), orderId: rzp, amount: o.total, email: o.email, phone: o.phone, name: o.shipping.name };
}

async function confirmationMail(token: string) {
  await notifyOrder('accessToken', token);
  const [o] = await query<{ id: string; number: string; email: string; total: number }>('select id, number, email, total from "Order" where "accessToken" = $1', [token]);
  if (o) await sendOrderUpdate(o.id);
  if (o) await sendMail(o.email, `Your Craftifue order ${o.number}`, `Thank you. We have your order ${o.number} for ${formatINR(o.total)}.\n\nSee it here: ${siteUrl()}/order/${token}`);
}

export async function placeOrder(input: { cart: CartLine[]; coupon: string; method: string; email: string; shipping: Shipping; key: string; whatsapp?: boolean; gift?: { message: string } }): Promise<PlaceResult> {
  if (!hasDb()) return { error: 'Ordering is not available right now.' };
  const s = input.shipping ?? ({} as Shipping);
  const shipping: Shipping = { name: text(s.name, 100), phone: text(s.phone, 15), line1: text(s.line1), line2: text(s.line2), landmark: text(s.landmark), city: text(s.city, 80), state: text(s.state, 80), pincode: text(s.pincode, 6) };
  const email = text(input.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Enter a valid email.' };
  if (!shipping.name || !shipping.line1 || !shipping.city || !shipping.state) return { error: 'Fill in your name and full address.' };
  if (!/^(\+91)?[6-9]\d{9}$/.test(shipping.phone.replace(/[\s-]/g, ''))) return { error: 'Enter a 10-digit mobile number.' };
  if (!/^[1-9]\d{5}$/.test(shipping.pincode)) return { error: 'Enter a 6-digit pincode.' };
  if (!/^[0-9a-f-]{36}$/.test(input.key)) return { error: 'Refresh the page and try again.' };
  const pay = method(input.method);
  if (pay === 'RAZORPAY' && !razorpayReady()) return { error: 'Online payment is not set up yet. Choose cash on delivery.' };
  if (await limited('order', 10)) return { error: 'Too many orders in a short time. Wait 15 minutes.' };
  const user = await currentCustomer();
  try {
    const order = await createOrder({ cart: input.cart, coupon: input.coupon, method: pay, email, shipping, key: input.key, userId: user?.id ?? null, gift: input.gift ? { message: text(input.gift.message) } : undefined });
    if (input.whatsapp === true && (await getSettings()).whatsappEnabled === 'true') await query('update "Order" set "whatsappOptIn" = true where id = $1', [order.id]);
    if (user) await query(`insert into "Address" (id, "userId", name, phone, line1, line2, landmark, city, state, pincode)
      select $1,$2,$3,$4,$5,$6,$7,$8,$9,$10 where not exists (select 1 from "Address" where "userId" = $2 and line1 = $5 and pincode = $10)`,
      [randomUUID(), user.id, shipping.name, shipping.phone, shipping.line1, shipping.line2, shipping.landmark, shipping.city, shipping.state, shipping.pincode]);
    revalidatePath('/', 'layout');
    if (order.method === 'COD') { after(() => confirmationMail(order.accessToken)); return { token: order.accessToken, number: order.number, pay: null }; }
    return { token: order.accessToken, number: order.number, pay: await payDetails(order.id) };
  } catch (e) {
    if (e instanceof OrderError) return { error: e.message };
    console.error(e);
    return { error: 'We could not place the order. Nothing was charged. Try again.' };
  }
}

const orderId = async (token: string) => (await query<{ id: string }>('select id from "Order" where "accessToken" = $1', [text(token, 64)]))[0]?.id;

export async function retryPayment(token: string): Promise<PayDetails | null> {
  if (!hasDb() || (await limited('retry', 20))) return null;
  const id = await orderId(token);
  return id ? payDetails(id) : null;
}

export async function confirmPayment(token: string, reply: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }): Promise<boolean> {
  const rzp = text(reply?.razorpay_order_id, 60), paymentId = text(reply?.razorpay_payment_id, 60);
  if (!hasDb() || !paymentSignatureOk(rzp, paymentId, text(reply?.razorpay_signature, 128))) return false;
  const done = await markPaid(rzp, paymentId, null);
  if (done) { after(() => confirmationMail(text(token, 64))); revalidatePath('/order/[token]', 'page'); }
  return done;
}

export async function payOnDelivery(token: string): Promise<string> {
  if (!hasDb() || (await limited('retry', 20))) return 'Try again in a few minutes.';
  const error = await switchToCod(text(token, 64));
  if (!error) { after(() => confirmationMail(text(token, 64))); revalidatePath('/order/[token]', 'page'); }
  return error;
}

export async function cancelOrder(token: string): Promise<string> {
  const user = await currentCustomer();
  if (!user) return 'Sign in to cancel this order.';
  const [o] = await query<{ id: string }>(`select id from "Order" where "accessToken" = $1 and "userId" = $2 and status in ('PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'PACKED')`, [text(token, 64), user.id]);
  if (!o) return 'This order can no longer be cancelled.';
  await changeStatus(o.id, 'CANCELLED');
  after(() => sendOrderUpdate(o.id));
  revalidatePath('/', 'layout');
  return '';
}

export async function submitReview(slug: string, _: string, form: FormData): Promise<string> {
  const user = await currentCustomer();
  if (!user) return 'Sign in to write a review.';
  const rating = Number(form.get('rating')), title = text(form.get('title'), 100), body = text(form.get('body'), 1500);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || body.length < 5) return 'Choose a rating and write a few words.';
  // Only files this store's upload route created can be attached.
  let media: string[] = [];
  try { media = (JSON.parse(String(form.get('media') || '[]')) as unknown[]).filter((m): m is string => typeof m === 'string' && m.startsWith('/media/reviews/') && KEY.test(m.slice(7))).slice(0, 3); } catch { /* no media */ }
  await query(`insert into "Review" (id, "productId", "userId", author, rating, title, body, verified, media)
    select $1, p.id, $3, $4, $5, $6, $7, exists (select 1 from "Order" o join "OrderItem" i on i."orderId" = o.id where o."userId" = $3 and i."productId" = p.id and o.status = 'DELIVERED'), $8
    from "Product" p where p.slug = $2
    on conflict ("productId", "userId") do update set rating = $5, title = $6, body = $7, media = $8, status = 'PENDING'`,
    [randomUUID(), slug, user.id, user.name, rating, title, body, JSON.stringify(media)]);
  after(() => notifyAdmin(`New review for ${slug}`, [['From', user.name], ['Email', user.email], ['Rating', `${rating}/5`], ['Title', title], ['Review', `\n${body}`], ['Approve', `${siteUrl()}/admin/reviews`]], user.email));
  return 'Thank you. Your review will show after it is checked.';
}

export async function requestReturn(token: string, _: string, form: FormData): Promise<string> {
  const user = await currentCustomer();
  const reason = text(form.get('reason'), 500);
  if (!user) return 'Sign in to request a return.';
  if (reason.length < 5) return 'Tell us why you want to return it.';
  const done = await query(`insert into "ReturnRequest" (id, "orderId", "userId", reason)
    select $1, o.id, $3, $4 from "Order" o where o."accessToken" = $2 and o."userId" = $3 and o.status = 'DELIVERED'
      and not exists (select 1 from "ReturnRequest" r where r."orderId" = o.id) returning id`, [randomUUID(), text(token, 64), user.id, reason]);
  if (done.length) after(() => notifyAdmin('Return requested', [['From', user.name], ['Email', user.email], ['Reason', reason], ['Manage', `${siteUrl()}/admin/returns`]], user.email));
  return done.length ? 'Return requested. We will reply by email.' : 'A return cannot be requested for this order.';
}

/** What checkout would say about this pincode, for the product page. */
export async function checkPincode(pincode: string): Promise<string> {
  const pin = text(pincode, 6);
  if (!/^[1-9]\d{5}$/.test(pin)) return 'Enter a 6-digit pincode.';
  const s = await getSettings();
  if (!hasDb() || s.deliveryCheckEnabled !== 'true' || (await limited('pincode', 60))) return 'Delivery is shown at checkout.';
  const [rule] = await query<{ serviceable: boolean; codAvailable: boolean; fee: number | null }>(`select serviceable, "codAvailable", fee from "PincodeRule" where $1 like prefix || '%' order by length(prefix) desc limit 1`, [pin]);
  if (rule && !rule.serviceable) return `Sorry, we do not deliver to ${pin} yet.`;
  const fee = rule?.fee ?? Math.round((Number(s.shippingFee) || 0) * 100);
  const free = Number(s.freeShippingAt) || 0;
  return `We deliver to ${pin}. Shipping ${fee ? formatINR(fee) : 'is free'}${fee && free ? `, free on orders of ₹${free} or more` : ''}. ${s.codEnabled === 'true' && (rule?.codAvailable ?? true) ? 'Cash on delivery available.' : 'Online payment only.'}`;
}
