import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { pool, query } from './db';
import { checkoutPerks, earlyHours } from './loyalty';
import { codAllowed, couponItems, totals, type Coupon, type Totals } from './pricing';
import { getSettings } from './settings';

export type CartLine = { slug: string; qty: number; v?: string; note?: string };
export type QuoteLine = { productId: string; variantId: string; slug: string; name: string; variantName: string; sku: string; image: string; hsn: string; price: number; quantity: number; gstRate: number; note: string };
export type Quote = Totals & { lines: QuoteLine[]; errors: string[]; couponCode: string | null; couponMessage: string; codOk: boolean; ordering: boolean; discountLabel: string; nudge: string; giftOffer: number | null };
export type Shipping = { name: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string };

const NOW = `(now() at time zone 'utc')`;
const PAY_MINUTES = 30;
export class OrderError extends Error {}
/** Marks an order that followed a cart reminder, for the analytics report. Customers never see event notes. */
export const REMINDED_NOTE = 'Order placed after a cart reminder';

export async function tx<T>(work: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

/** Puts an order's stock and coupon use back. Runs once: guarded by stockHeld. */
export async function release(c: PoolClient, orderId: string) {
  const held = await c.query('update "Order" set "stockHeld" = false where id = $1 and "stockHeld" returning "couponCode"', [orderId]);
  if (!held.rowCount) return;
  const items = await c.query('select "productId", "variantId", quantity from "OrderItem" where "orderId" = $1', [orderId]);
  for (const i of items.rows) {
    await c.query('update "Variant" set stock = stock + $2 where id = $1', [i.variantId, i.quantity]);
    await c.query('update "Product" set stock = stock + $2, "soldCount" = greatest("soldCount" - $2, 0) where id = $1', [i.productId, i.quantity]);
  }
  await c.query('update "Coupon" set "usedCount" = greatest("usedCount" - 1, 0) where code = $1', [held.rows[0].couponCode]);
}

/** Takes stock for an order, or returns false and changes nothing. */
async function hold(c: PoolClient, items: { productId: string; variantId: string | null; quantity: number }[]) {
  await c.query('savepoint hold');
  for (const i of items) {
    const v = await c.query('update "Variant" set stock = stock - $2 where id = $1 and stock >= $2', [i.variantId, i.quantity]);
    if (!v.rowCount) { await c.query('rollback to savepoint hold'); return false; }
    await c.query('update "Product" set stock = greatest(stock - $2, 0), "soldCount" = "soldCount" + $2 where id = $1', [i.productId, i.quantity]);
  }
  return true;
}

/** Unpaid online orders give their stock back after the payment window. */
export async function releaseExpired() {
  const old = await query<{ id: string }>(`select id from "Order" where status = 'PENDING_PAYMENT' and "expiresAt" < ${NOW} limit 20`);
  for (const { id } of old) {
    await tx(async (c) => {
      const done = await c.query(`update "Order" set status = 'CANCELLED' where id = $1 and status = 'PENDING_PAYMENT' and "paymentStatus" <> 'PAID' returning id`, [id]);
      if (!done.rowCount) return;
      await release(c, id);
      await c.query(`insert into "OrderEvent" (id, "orderId", status, note) values ($1, $2, 'CANCELLED', 'Payment window ended')`, [randomUUID(), id]);
    });
  }
}

async function findCoupon(code: string, email: string, early: number): Promise<{ coupon?: Coupon; message: string }> {
  const [c] = await query<Coupon & { usageLimit: number; usedCount: number; perUserLimit: number; ownerEmail: string | null }>(
    `select *, coalesce(to_jsonb(c)->>'products', '') products from "Coupon" c where code = $1 and active and ("startsAt" is null or "startsAt" <= ${NOW} or ("showOnSite" and "startsAt" <= ${NOW} + make_interval(hours => $2)))
      and ("endsAt" is null or "endsAt" > ${NOW})`, [code, early]);
  if (!c || (c.usageLimit > 0 && c.usedCount >= c.usageLimit)) return { message: 'This code is not valid.' };
  if (c.ownerEmail && c.ownerEmail !== email.toLowerCase()) return { message: 'Sign in with the account that owns this reward code.' };
  if (c.perUserLimit > 0 && email) {
    const [used] = await query<{ n: number }>(`select count(*)::int n from "Order" where "couponCode" = $1 and lower(email) = lower($2) and status <> 'CANCELLED'`, [code, email]);
    if (used.n >= c.perUserLimit) return { message: 'You have already used this code.' };
  }
  return { coupon: c, message: '' };
}

/** Prices, stock and fees always come from the database, never from the browser. */
export async function quote(cart: CartLine[], opts: { coupon?: string; pincode?: string; method: 'RAZORPAY' | 'COD'; email?: string; userId?: string | null; gift?: boolean }): Promise<Quote> {
  await releaseExpired();
  const s = await getSettings();
  const errors: string[] = [], lines: QuoteLine[] = [];
  for (const line of cart.slice(0, 50)) {
    const qty = Math.min(Math.max(Math.floor(Number(line.qty)) || 0, 0), 10);
    const [row] = await query<QuoteLine & { stock: number; customRequired: boolean; customMaxLength: number; options: boolean }>(`
      select p.id "productId", v.id "variantId", p.slug, p.name, v.name "variantName", v.sku, v.price, v.stock, p."gstRate", p.hsn,
        p."customRequired", p."customMaxLength", (p."customColours" <> '' or p."customDesigns" <> '') options,
        coalesce((select url from "ProductImage" i where i."productId" = p.id order by i."sortOrder" limit 1), '') image
      from "Product" p join "Variant" v on v."productId" = p.id and v.active join "Category" c on c.id = p."categoryId" and c.active
      where p.slug = $1 and p.active and ($2::text is null or v.id = $2) order by v.price, v."sortOrder" limit 1`, [String(line.slug), line.v ?? null]);
    if (!row || !qty) { errors.push('An item in your cart is no longer available. Remove it to continue.'); continue; }
    // Colour and design choices travel with the personalisation text.
    const note = row.customRequired || row.options ? String(line.note ?? '').trim().slice(0, row.customMaxLength + (row.options ? 80 : 0)) : '';
    if (row.customRequired && !note) errors.push(`Add the personalisation text for ${row.name}.`);
    if (row.stock < qty) errors.push(row.stock > 0 ? `Only ${row.stock} left of ${row.name}.` : `${row.name} is sold out.`);
    lines.push({ ...row, quantity: qty, note });
  }
  if (!lines.length) errors.push('Your cart is empty.');
  const pin = opts.pincode && /^\d{6}$/.test(opts.pincode)
    ? (await query<{ serviceable: boolean; codAvailable: boolean; fee: number | null }>(`select serviceable, "codAvailable", fee from "PincodeRule" where $1 like prefix || '%' order by length(prefix) desc limit 1`, [opts.pincode]))[0]
    : undefined;
  if (pin && !pin.serviceable) errors.push('We do not deliver to this pincode yet.');
  const code = String(opts.coupon ?? '').trim().toUpperCase();
  const found = code ? await findCoupon(code, opts.email ?? '', await earlyHours(opts.userId, s)) : { message: '' as string, coupon: undefined };
  const { perks, nudge } = await checkoutPerks(opts.userId, lines.reduce((n, l) => n + l.price * l.quantity, 0), s);
  const t = totals(lines, s, opts.method, found.coupon, pin?.fee, perks, opts.gift);
  const short = found.coupon && t.subtotal < found.coupon.minSubtotal;
  const none = !!found.coupon && !couponItems(lines, found.coupon).length;
  return {
    ...t, lines, errors,
    giftOffer: s.giftWrapEnabled === 'true' ? Math.round((Number(s.giftWrapFee) || 0) * 100) : null,
    couponCode: found.coupon && !short && !none ? code : null,
    couponMessage: found.message || (none ? `${code} is for particular products, and none of them are in your cart.` : short ? `Add more to use ${code}. It needs a subtotal of ₹${found.coupon!.minSubtotal / 100}.` : code ? `${code} applied.` : ''),
    codOk: codAllowed(s, t.total, pin?.codAvailable ?? true),
    ordering: s.ordersEnabled !== 'false',
    discountLabel: perks?.label ?? '',
    nudge,
  };
}

export type Placed = { id: string; number: string; accessToken: string; total: number; method: 'RAZORPAY' | 'COD' };

export async function createOrder(input: { cart: CartLine[]; coupon?: string; method: 'RAZORPAY' | 'COD'; email: string; shipping: Shipping; key: string; userId: string | null; gift?: { message: string } }): Promise<Placed> {
  const select = `select id, number, "accessToken", total, "paymentMethod" method from "Order" where "idempotencyKey" = $1`;
  const [again] = await query<Placed>(select, [input.key]);
  if (again) return again; // a double click or a retried request
  const q = await quote(input.cart, { coupon: input.coupon, pincode: input.shipping.pincode, method: input.method, email: input.email, userId: input.userId, gift: !!input.gift });
  if (!q.ordering) throw new OrderError('We are not taking orders right now.');
  if (q.errors.length) throw new OrderError(q.errors[0]);
  if (input.method === 'COD' && !q.codOk) throw new OrderError('Cash on delivery is not available for this order.');
  const id = randomUUID(), accessToken = randomBytes(24).toString('base64url');
  const number = `CF${new Date().toISOString().slice(2, 7).replace('-', '')}-${randomInt(100000, 1000000)}`;
  const status = input.method === 'COD' ? 'CONFIRMED' : 'PENDING_PAYMENT';
  await tx(async (c) => {
    if (!(await hold(c, q.lines))) throw new OrderError('Some items just sold out. Check your cart and try again.');
    await c.query(`insert into "Order" (id, number, "accessToken", "idempotencyKey", "userId", email, phone, shipping, status, "paymentMethod",
        subtotal, discount, "shippingFee", "codFee", tax, "taxInclusive", total, "couponCode", "expiresAt")
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::"OrderStatus",$10::text::"PaymentMethod",$11,$12,$13,$14,$15,$16,$17,$18,
        case when $10::text = 'RAZORPAY' then ${NOW} + make_interval(mins => $19) end)`,
      [id, number, accessToken, input.key, input.userId, input.email, input.shipping.phone, JSON.stringify(input.shipping), status, input.method,
        q.subtotal, q.discount, q.shippingFee, q.codFee, q.tax, q.taxInclusive, q.total, q.couponCode, PAY_MINUTES]);
    // Written apart, so orders without a gift never depend on the gift columns.
    if (input.gift && (await getSettings()).giftWrapEnabled === 'true') await c.query('update "Order" set "giftWrap" = true, "giftMessage" = $2, "giftFee" = $3 where id = $1', [id, input.gift.message, q.giftFee]);
    for (const l of q.lines) {
      const line = l.price * l.quantity;
      const tax = Math.round(q.taxInclusive ? line - line / (1 + l.gstRate / 100) : (line * l.gstRate) / 100);
      await c.query(`insert into "OrderItem" (id, "orderId", "variantId", "productId", name, "variantName", sku, image, hsn, price, quantity, "gstRate", "taxAmount", customization)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [randomUUID(), id, l.variantId, l.productId, l.name, l.variantName, l.sku, l.image, l.hsn, l.price, l.quantity, l.gstRate, tax, l.note]);
    }
    if (q.couponCode) await c.query('update "Coupon" set "usedCount" = "usedCount" + 1 where code = $1', [q.couponCode]);
    const saved = await c.query(`update "AbandonedCart" set recovered = true where lower(email) = lower($1) and not recovered
      returning ("remindCount" > 0 and "remindedAt" > ${NOW} - interval '7 days') reminded`, [input.email]);
    await c.query(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3::text::"OrderStatus",$4)`, [randomUUID(), id, status, saved.rows[0]?.reminded ? REMINDED_NOTE : 'Order placed']);
  });
  return { id, number, accessToken, total: q.total, method: input.method };
}

/** Records a verified payment. Safe to call twice (browser and webhook both do). */
export async function markPaid(razorpayOrderId: string, paymentId: string, amount: number | null, method = ''): Promise<boolean> {
  return tx(async (c) => {
    const { rows: [o] } = await c.query('select id, status::text status, total, "paymentStatus"::text paid, "stockHeld" from "Order" where "razorpayOrderId" = $1 for update', [razorpayOrderId]);
    if (!o || (amount !== null && amount !== o.total)) return false;
    await c.query(`insert into "Payment" (id, "orderId", provider, "razorpayPaymentId", method, amount, status) values ($1,$2,'razorpay',$3,$4,$5,'captured') on conflict ("razorpayPaymentId") do nothing`,
      [randomUUID(), o.id, paymentId, method, o.total]);
    if (o.paid === 'PAID') return true;
    let status = o.status === 'PENDING_PAYMENT' ? 'CONFIRMED' : o.status;
    let note = 'Paid online';
    if (o.status === 'CANCELLED') {
      const items = (await c.query('select "productId", "variantId", quantity from "OrderItem" where "orderId" = $1', [o.id])).rows;
      if (!o.stockHeld && (await hold(c, items))) { status = 'CONFIRMED'; await c.query('update "Order" set "stockHeld" = true where id = $1', [o.id]); }
      else note = 'Paid after cancellation: refund needed';
    }
    await c.query(`update "Order" set "paymentStatus" = 'PAID', "paymentMethod" = 'RAZORPAY', "codFee" = 0, status = $2::text::"OrderStatus", "expiresAt" = null where id = $1`, [o.id, status]);
    await c.query(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3::text::"OrderStatus",$4)`, [randomUUID(), o.id, status, note]);
    return true;
  });
}

/** An unpaid online order becomes cash on delivery, with the COD fee added. */
export async function switchToCod(accessToken: string): Promise<string> {
  const s = await getSettings();
  return tx(async (c) => {
    const { rows: [o] } = await c.query(`select id, total from "Order" where "accessToken" = $1 and status = 'PENDING_PAYMENT' and "paymentStatus" <> 'PAID' for update`, [accessToken]);
    if (!o) return 'This order can no longer be changed.';
    const fee = Math.round((Number(s.codFee) || 0) * 100);
    if (!codAllowed(s, o.total + fee)) return 'Cash on delivery is not available for this order.';
    await c.query(`update "Order" set "paymentMethod" = 'COD', status = 'CONFIRMED', "codFee" = $2, total = total + $2, "expiresAt" = null where id = $1`, [o.id, fee]);
    await c.query(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,'CONFIRMED','Changed to cash on delivery')`, [randomUUID(), o.id]);
    return '';
  });
}

/** Admin status change. Cancelled and returned are final, so stock is never counted twice. */
export async function changeStatus(id: string, status: string) {
  await tx(async (c) => {
    const { rows: [o] } = await c.query('select status::text status from "Order" where id = $1 for update', [id]);
    if (!o || o.status === status || o.status === 'CANCELLED' || o.status === 'RETURNED') return;
    await c.query(`update "Order" set status = $2::text::"OrderStatus", "expiresAt" = null,
      "deliveredAt" = case when $2::text = 'DELIVERED' then ${NOW} else "deliveredAt" end,
      "paymentStatus" = case when $2::text = 'DELIVERED' and "paymentMethod" = 'COD' then 'PAID'::"PaymentStatus" else "paymentStatus" end
      where id = $1`, [id, status]);
    if (status === 'CANCELLED' || status === 'RETURNED') await release(c, id);
    await c.query(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3::text::"OrderStatus",'Changed in admin')`, [randomUUID(), id, status]);
  });
}
