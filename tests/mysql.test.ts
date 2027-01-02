// Runs the database code against a real MySQL or MariaDB server. Skipped unless TEST_MYSQL_URL is set.
// The database it points to is emptied: use a throwaway one.
import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const url = process.env.TEST_MYSQL_URL;
const sent: string[] = [];
vi.mock('../lib/mail', () => ({
  sendMail: async (to: string, _: string, body: string) => { sent.push(`${to}\n${body}`); },
  emailReady: () => true,
  siteUrl: () => 'https://example.com',
}));

describe.skipIf(!url)('MySQL', () => {
  let db: typeof import('../lib/db');
  beforeAll(async () => {
    const c = await mysql.createConnection({ uri: url, multipleStatements: true, allowPublicKeyRetrieval: true });
    await c.query('set foreign_key_checks = 0');
    const [tables] = await c.query('show tables');
    for (const t of tables as Record<string, string>[]) await c.query(`drop table \`${Object.values(t)[0]}\``);
    await c.query('set foreign_key_checks = 1');
    await c.query(readFileSync('db/mysql/schema.sql', 'utf8'));
    await c.end();
    process.env.MYSQL_URL = url;
    db = await import('../lib/db');
    await db.exec('insert into "Category" (id, name, slug) values ($1,$2,$3)', ['c1', 'Kits', 'kits']);
    await db.exec('insert into "Product" (id, name, slug, "categoryId", price, mrp, stock, "updatedAt") values ($1,$2,$3,$4,100,100,5,utc_timestamp(3))', ['p1', 'Kit ₹ 🎨', 'kit', 'c1']);
    await db.exec('insert into "Variant" (id, "productId", name, sku, price, mrp, stock, "sortOrder") values ($1,$2,$3,$4,200,200,2,1), ($5,$2,$6,$7,100,100,3,0)', ['v1', 'p1', 'Large', 'S1', 'v2', 'Small', 'S2']);
    await db.exec('insert into "User" (id, email, name, "passwordHash") values ($1,$2,$3,$4)', ['u1', 'a@example.com', 'Asha', 'x']);
  });
  afterAll(async () => { await (globalThis as { mysqlPool?: { end(): Promise<void> } }).mysqlPool?.end(); });

  it('keeps types, case and UTC times', async () => {
    const [p] = await db.query<{ active: boolean; createdAt: Date; name: string; tags: unknown }>('select active, "createdAt", name, tags from "Product" where id = $1', ['p1']);
    expect([p.active, p.name, p.tags]).toEqual([true, 'Kit ₹ 🎨', []]);
    expect(Math.abs(p.createdAt.getTime() - Date.now())).toBeLessThan(60_000);
    expect(await db.query('select 1 from "User" where id = $1', ['U1'])).toEqual([]);
  });

  it('rolls a failed transaction back', async () => {
    await expect(db.tx(async (c) => { await c.exec('update "Product" set stock = 0'); throw new Error('stop'); })).rejects.toThrow('stop');
    expect((await db.query<{ stock: number }>('select stock from "Product"'))[0].stock).toBe(5);
  });

  it('lists the catalogue with options cheapest first', async () => {
    const [p] = await (await import('../lib/store')).getCatalog();
    expect(p.variants?.map((v) => v.name)).toEqual(['Small', 'Large']);
    expect(p.custom).toBeUndefined();
  });

  it('counts attempts in a window and starts again after it', async () => {
    const { allow } = await import('../lib/limit');
    expect([await allow('k', 2, 60), await allow('k', 2, 60), await allow('k', 2, 60)]).toEqual([true, true, false]);
    await db.exec('update "RateLimit" set "resetAt" = utc_timestamp(3) - interval 1 second');
    expect(await allow('k', 2, 60)).toBe(true);
  });

  it('returns stock from an unpaid order once the window ends, then records a late payment', async () => {
    const { createOrder, releaseExpired, markPaid } = await import('../lib/orders');
    const shipping = { name: 'Asha', phone: '9876543210', line1: 'x', line2: '', landmark: '', city: 'Kolkata', state: 'WB', pincode: '700001' };
    const input = { cart: [{ slug: 'kit', v: 'v1', qty: 2 }], method: 'RAZORPAY' as const, email: 'a@example.com', shipping, key: 'key-1', userId: 'u1' };
    const order = await createOrder(input);
    expect((await createOrder(input)).id).toBe(order.id);
    const stock = async () => (await db.query<{ stock: number }>('select stock from "Variant" where id = $1', ['v1']))[0].stock;
    expect(await stock()).toBe(0);
    await db.exec('update "Order" set "expiresAt" = utc_timestamp(3) - interval 1 minute, "razorpayOrderId" = $2 where id = $1', [order.id, 'order_1']);
    await releaseExpired();
    await releaseExpired();
    expect(await stock()).toBe(2);
    expect(await markPaid('order_1', 'pay_1', null)).toBe(true);
    expect(await markPaid('order_1', 'pay_1', null)).toBe(true);
    expect(await stock()).toBe(0);
    const [o] = await db.query<{ status: string; paymentStatus: string; shipping: { city: string } }>('select status, "paymentStatus", shipping from "Order"');
    expect([o.status, o.paymentStatus, o.shipping.city]).toEqual(['CONFIRMED', 'PAID', 'Kolkata']);
    expect(await db.query('select 1 from "Payment"')).toHaveLength(1);
  });

  it('resets a password once and ends sessions', async () => {
    const { sendReset, resetPassword } = await import('../lib/reset');
    await db.exec('insert into "Session" (id, "userId", "expiresAt") values ($1,$2,utc_timestamp(3) + interval 1 hour)', ['s1', 'u1']);
    await sendReset('A@example.com', ['CUSTOMER']);
    const token = sent.at(-1)!.split('#')[1].split('\n')[0];
    expect(await resetPassword(token, 'a-new-long-password')).toBe('customer');
    expect(await resetPassword(token, 'another-long-password')).toBeNull();
    expect(await db.query('select 1 from "Session"')).toEqual([]);
  });

  it('spends a points balance only once when two requests arrive together', async () => {
    await db.exec('insert into "Setting" ("key", value) values ($1,$2), ($3,$4)', ['loyaltyEnabled', 'true', 'minRedeemPoints', '10']);
    await db.exec('insert into "LoyaltyEntry" (id, "userId", points, reason, ref) values ($1,$2,500,$3,$4)', ['l1', 'u1', 'test', 'r1']);
    const { redeem } = await import('../lib/loyalty');
    const user = { id: 'u1', email: 'a@example.com' };
    const results = await Promise.all([redeem(user, 500), redeem(user, 500)]);
    expect(results.filter((r) => r.code)).toHaveLength(1);
    expect(await db.query('select 1 from "Coupon"')).toHaveLength(1);
  });

  it('sends a saved-cart reminder once', async () => {
    await db.exec('insert into "Setting" ("key", value) values ($1,$2)', ['cartReminderEnabled', 'true']);
    const { saveCart } = await import('../lib/carts');
    const { getCatalog } = await import('../lib/store');
    const catalogue = await getCatalog();
    await saveCart({ email: 'b@example.com', consent: true, lines: [{ slug: 'kit', qty: 1 }] }, catalogue);
    await saveCart({ email: 'b@example.com', consent: true, lines: [{ slug: 'kit', qty: 1 }] }, catalogue);
    await db.exec('update "AbandonedCart" set "updatedAt" = utc_timestamp(3) - interval 1 day');
    const { sendCartReminders } = await import('../lib/reminders');
    const before = sent.length;
    expect([await sendCartReminders(), await sendCartReminders()]).toEqual([1, 0]);
    expect(sent.length - before).toBe(1);
  });
});
