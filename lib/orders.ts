import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { query, tx, type Db } from './db';
import { codAllowed, totals, type Coupon, type Totals } from './pricing';
import { getSettings } from './settings';

export type CartLine = { slug: string; qty: number; v?: string; note?: string };
export type QuoteLine = { productId: string; variantId: string; slug: string; name: string; variantName: string; sku: string; image: string; hsn: string; price: number; quantity: number; gstRate: number; note: string };
export type Quote = Totals & { lines: QuoteLine[]; errors: string[]; couponCode: string | null; couponMessage: string; codOk: boolean; ordering: boolean };
export type Shipping = { name: string; phone: string; line1: string; line2: string; landmark: string; city: string; state: string; pincode: string };

const NOW = 'utc_timestamp(3)';
const PAY_MINUTES = 30;
export class OrderError extends Error {}

/** Puts an order's stock and coupon use back. Runs once: guarded by stockHeld. */
export async function release(c: Db, orderId: string) {
  const [held] = await c.query<{ couponCode: string | null }>('select "couponCode" from "Order" where id = $1 and "stockHeld" for update', [orderId]);
  if (!held) return;
  await c.exec('update "Order" set "stockHeld" = false where id = $1', [orderId]);
  const items = await c.query<Held>('select "productId", "variantId", quantity from "OrderItem" where "orderId" = $1', [orderId]);
  for (const i of items) {
    await c.exec('update "Variant" set stock = stock + $2 where id = $1', [i.variantId, i.quantity]);
    await c.exec('update "Product" set stock = stock + $2, "soldCount" = greatest("soldCount" - $2, 0) where id = $1', [i.productId, i.quantity]);
  }
  await c.exec('update "Coupon" set "usedCount" = greatest("usedCount" - 1, 0) where code = $1', [held.couponCode]);
}

type Held = { productId: string; variantId: string | null; quantity: number };

/** Takes stock for an order, or returns false and changes nothing. */
async function hold(c: Db, items: Held[]) {
  await c.exec('savepoint hold');
  for (const i of items) {
    const taken = await c.exec('update "Variant" set stock = stock - $2 where id = $1 and stock >= $2', [i.variantId, i.quantity]);
    if (!taken) { await c.exec('rollback to savepoint hold'); return false; }
    await c.exec('update "Product" set stock = greatest(stock - $2, 0), "soldCount" = "soldCount" + $2 where id = $1', [i.productId, i.quantity]);
  }
  return true;
}

/** Unpaid online orders give their stock back after the payment window. */
export async function releaseExpired() {
  const old = await query<{ id: string }>(`select id from "Order" where status = 'PENDING_PAYMENT' and "expiresAt" < ${NOW} limit 20`);
  for (const { id } of old) {
    await tx(async (c) => {
      const done = await c.exec(`update "Order" set status = 'CANCELLED' where id = $1 and status = 'PENDING_PAYMENT' and "paymentStatus" <> 'PAID'`, [id]);
      if (!done) return;
      await release(c, id);
      await c.exec(`insert into "OrderEvent" (id, "orderId", status, note) values ($1, $2, 'CANCELLED', 'Payment window ended')`, [randomUUID(), id]);
    });
  }
}

async function findCoupon(code: string, email: string): Promise<{ coupon?: Coupon; message: string }> {
  const [c] = await query<Coupon & { usageLimit: number; usedCount: number; perUserLimit: number; ownerEmail: string | null }>(
    `select * from "Coupon" where code = $1 and active and ("startsAt" is null or "startsAt" <= ${NOW}) and ("endsAt" is null or "endsAt" > ${NOW})`, [code]);
  if (!c || (c.usageLimit > 0 && c.usedCount >= c.usageLimit)) return { message: 'This code is not valid.' };
  if (c.ownerEmail && c.ownerEmail !== email.toLowerCase()) return { message: 'Sign in with the account that owns this reward code.' };
  if (c.perUserLimit > 0 && email) {
    const [used] = await query<{ n: number }>(`select count(*) n from "Order" where "couponCode" = $1 and lower(email) = lower($2) and status <> 'CANCELLED'`, [code, email]);
    if (used.n >= c.perUserLimit) return { message: 'You have already used this code.' };
  }
  return { coupon: c, message: '' };
}

/** Prices, stock and fees always come from the database, never from the browser. */
export async function quote(cart: CartLine[], opts: { coupon?: string; pincode?: string; method: 'RAZORPAY' | 'COD'; email?: string }): Promise<Quote> {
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
      where p.slug = $1 and p.active and ($2 is null or v.id = $2) order by v.price, v."sortOrder" limit 1`, [String(line.slug), line.v ?? null]);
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
  const found = code ? await findCoupon(code, opts.email ?? '') : { message: '' as string, coupon: undefined };
  const t = totals(lines, s, opts.method, found.coupon, pin?.fee);
  const short = found.coupon && t.subtotal < found.coupon.minSubtotal;
  return {
    ...t, lines, errors,
    couponCode: found.coupon && !short ? code : null,
    couponMessage: found.message || (short ? `Add more to use ${code}. It needs a subtotal of ₹${found.coupon!.minSubtotal / 100}.` : code ? `${code} applied.` : ''),
    codOk: codAllowed(s, t.total, pin?.codAvailable ?? true),
    ordering: s.ordersEnabled !== 'false',
  };
}

export type Placed = { id: string; number: string; accessToken: string; total: number; method: 'RAZORPAY' | 'COD' };

export async function createOrder(input: { cart: CartLine[]; coupon?: string; method: 'RAZORPAY' | 'COD'; email: string; shipping: Shipping; key: string; userId: string | null }): Promise<Placed> {
  const select = `select id, number, "accessToken", total, "paymentMethod" method from "Order" where "idempotencyKey" = $1`;
  const [again] = await query<Placed>(select, [input.key]);
  if (again) return again; // a double click or a retried request
  const q = await quote(input.cart, { coupon: input.coupon, pincode: input.shipping.pincode, method: input.method, email: input.email });
  if (!q.ordering) throw new OrderError('We are not taking orders right now.');
  if (q.errors.length) throw new OrderError(q.errors[0]);
  if (input.method === 'COD' && !q.codOk) throw new OrderError('Cash on delivery is not available for this order.');
  const id = randomUUID(), accessToken = randomBytes(24).toString('base64url');
  const number = `CF${new Date().toISOString().slice(2, 7).replace('-', '')}-${randomInt(100000, 1000000)}`;
  const status = input.method === 'COD' ? 'CONFIRMED' : 'PENDING_PAYMENT';
  await tx(async (c) => {
    if (!(await hold(c, q.lines))) throw new OrderError('Some items just sold out. Check your cart and try again.');
    await c.exec(`insert into "Order" (id, number, "accessToken", "idempotencyKey", "userId", email, phone, shipping, status, "paymentMethod",
        subtotal, discount, "shippingFee", "codFee", tax, "taxInclusive", total, "couponCode", "expiresAt")
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
        case when $10 = 'RAZORPAY' then date_add(${NOW}, interval $19 minute) end)`,
      [id, number, accessToken, input.key, input.userId, input.email, input.shipping.phone, JSON.stringify(input.shipping), status, input.method,
        q.subtotal, q.discount, q.shippingFee, q.codFee, q.tax, q.taxInclusive, q.total, q.couponCode, PAY_MINUTES]);
    for (const l of q.lines) {
      const line = l.price * l.quantity;
      const tax = Math.round(q.taxInclusive ? line - line / (1 + l.gstRate / 100) : (line * l.gstRate) / 100);
      await c.exec(`insert into "OrderItem" (id, "orderId", "variantId", "productId", name, "variantName", sku, image, hsn, price, quantity, "gstRate", "taxAmount", customization)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [randomUUID(), id, l.variantId, l.productId, l.name, l.variantName, l.sku, l.image, l.hsn, l.price, l.quantity, l.gstRate, tax, l.note]);
    }
    if (q.couponCode) await c.exec('update "Coupon" set "usedCount" = "usedCount" + 1 where code = $1', [q.couponCode]);
    await c.exec(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3,'Order placed')`, [randomUUID(), id, status]);
    await c.exec(`update "AbandonedCart" set recovered = true where lower(email) = lower($1)`, [input.email]);
  });
  return { id, number, accessToken, total: q.total, method: input.method };
}

type OrderRow = { id: string; status: string; total: number; paid: string; stockHeld: boolean };

/** Records a verified payment. Safe to call twice (browser and webhook both do). */
export async function markPaid(razorpayOrderId: string, paymentId: string, amount: number | null, method = ''): Promise<boolean> {
  return tx(async (c) => {
    const [o] = await c.query<OrderRow>('select id, status, total, "paymentStatus" paid, "stockHeld" from "Order" where "razorpayOrderId" = $1 for update', [razorpayOrderId]);
    if (!o || (amount !== null && amount !== o.total)) return false;
    await c.exec(`insert into "Payment" (id, "orderId", provider, "razorpayPaymentId", method, amount, status) values ($1,$2,'razorpay',$3,$4,$5,'captured') on duplicate key update id = id`,
      [randomUUID(), o.id, paymentId, method, o.total]);
    if (o.paid === 'PAID') return true;
    let status = o.status === 'PENDING_PAYMENT' ? 'CONFIRMED' : o.status;
    let note = 'Paid online';
    if (o.status === 'CANCELLED') {
      const items = await c.query<Held>('select "productId", "variantId", quantity from "OrderItem" where "orderId" = $1', [o.id]);
      if (!o.stockHeld && (await hold(c, items))) { status = 'CONFIRMED'; await c.exec('update "Order" set "stockHeld" = true where id = $1', [o.id]); }
      else note = 'Paid after cancellation: refund needed';
    }
    await c.exec(`update "Order" set "paymentStatus" = 'PAID', "paymentMethod" = 'RAZORPAY', "codFee" = 0, status = $2, "expiresAt" = null where id = $1`, [o.id, status]);
    await c.exec(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3,$4)`, [randomUUID(), o.id, status, note]);
    return true;
  });
}

/** An unpaid online order becomes cash on delivery, with the COD fee added. */
export async function switchToCod(accessToken: string): Promise<string> {
  const s = await getSettings();
  return tx(async (c) => {
    const [o] = await c.query<OrderRow>(`select id, total from "Order" where "accessToken" = $1 and status = 'PENDING_PAYMENT' and "paymentStatus" <> 'PAID' for update`, [accessToken]);
    if (!o) return 'This order can no longer be changed.';
    const fee = Math.round((Number(s.codFee) || 0) * 100);
    if (!codAllowed(s, o.total + fee)) return 'Cash on delivery is not available for this order.';
    await c.exec(`update "Order" set "paymentMethod" = 'COD', status = 'CONFIRMED', "codFee" = $2, total = total + $2, "expiresAt" = null where id = $1`, [o.id, fee]);
    await c.exec(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,'CONFIRMED','Changed to cash on delivery')`, [randomUUID(), o.id]);
    return '';
  });
}

/** Admin status change. Cancelled and returned are final, so stock is never counted twice. */
export async function changeStatus(id: string, status: string) {
  await tx(async (c) => {
    const [o] = await c.query<OrderRow>('select status from "Order" where id = $1 for update', [id]);
    if (!o || o.status === status || o.status === 'CANCELLED' || o.status === 'RETURNED') return;
    await c.exec(`update "Order" set status = $2, "expiresAt" = null,
      "deliveredAt" = case when $2 = 'DELIVERED' then ${NOW} else "deliveredAt" end,
      "paymentStatus" = case when $2 = 'DELIVERED' and "paymentMethod" = 'COD' then 'PAID' else "paymentStatus" end
      where id = $1`, [id, status]);
    if (status === 'CANCELLED' || status === 'RETURNED') await release(c, id);
    await c.exec(`insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,$3,'Changed in admin')`, [randomUUID(), id, status]);
  });
}
