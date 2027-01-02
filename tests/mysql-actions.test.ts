// Calls every admin action, and the account actions that write, against a real server. See mysql.test.ts.
import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const url = process.env.TEST_MYSQL_URL;
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }));
vi.mock('next/navigation', () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); } }));
vi.mock('next/server', () => ({ after: () => {} }));
vi.mock('../lib/auth', async (original) => ({ ...(await original<typeof import('../lib/auth')>()), requireAdmin: async () => ({ id: 'a1', name: 'Owner', role: 'ADMIN' }), currentCustomer: async () => ({ id: 'u1', name: 'Asha', email: 'a@example.com' }) }));

const form = (fields: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};

describe.skipIf(!url)('MySQL: admin and account actions', () => {
  let db: typeof import('../lib/db');
  let admin: typeof import('../app/admin/actions');
  const one = async <T = Record<string, unknown>>(sql: string) => (await db.query<T>(sql))[0];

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
    admin = await import('../app/admin/actions');
    await db.exec('insert into "User" (id, email, name, "passwordHash", "referralCode") values ($1,$2,$3,$4,null), ($5,$6,$7,$4,$8)', ['u1', 'a@example.com', 'Asha', 'x', 'u2', 'b@example.com', 'Bela', 'abcdef1234']);
    await db.exec('insert into "Category" (id, name, slug) values ($1,$2,$3)', ['c1', 'Kits', 'kits']);
    await db.exec('insert into "Product" (id, name, slug, "categoryId", price, mrp, stock, "updatedAt") values ($1,$2,$2,$3,100,100,5,utc_timestamp(3))', ['p1', 'kit', 'c1']);
    await db.exec('insert into "Order" (id, number, "accessToken", "idempotencyKey", "userId", email, phone, shipping, status, "paymentMethod", subtotal, total) values ($1,$1,$1,$1,$2,$3,$4,$5,$6,$7,100,100)', ['o1', 'u1', 'a@example.com', '1', '{"name":"Asha"}', 'DELIVERED', 'COD']);
    await db.exec('insert into "ContactMessage" (id, name, email, message) values ($1,$2,$3,$4)', ['m1', 'A', 'a@example.com', 'hi']);
    await db.exec('insert into "AbandonedCart" (id, email, items, value, consent, "updatedAt") values ($1,$2,$3,1,true,utc_timestamp(3))', ['k1', 'a@example.com', '[]']);
    await db.exec('insert into "Review" (id, "productId", "userId", author, rating, body) values ($1,$2,$3,$4,4,$5)', ['r1', 'p1', 'u1', 'Asha', 'Lovely']);
    await db.exec('insert into "ReturnRequest" (id, "orderId", "userId", reason) values ($1,$2,$3,$4)', ['x1', 'o1', 'u1', 'broken']);
    await db.exec('insert into "AiQuestion" (id, session, question, answer, mode, answered) values ($1,$1,$1,$1,$1,true)', ['q1']);
    await db.exec('insert into "Session" (id, "userId", "expiresAt") values ($1,$2,utc_timestamp(3))', ['s1', 'u1']);
  });
  afterAll(async () => { await (globalThis as { mysqlPool?: { end(): Promise<void> } }).mysqlPool?.end(); });

  it('updates orders, carts, messages and answers', async () => {
    await admin.toggleCategory(form({ id: 'c1' }));
    await admin.setTracking(form({ id: 'o1', courier: 'Post', trackingNumber: '9', trackingUrl: '', notes: '' }));
    await admin.markPaidByHand(form({ id: 'o1' }));
    await admin.markCart(form({ id: 'k1' }));
    await admin.markMessage(form({ id: 'm1' }));
    await admin.markAnswer(form({ id: 'q1', correct: 'true' }));
    expect((await one('select active from "Category"')).active).toBe(false);
    expect(await one('select courier, "paymentStatus" from "Order"')).toEqual({ courier: 'Post', paymentStatus: 'PAID' });
    const m = await one('select handled, "handledAt" from "ContactMessage"');
    expect([m.handled, m.handledAt instanceof Date]).toEqual([true, true]);
    await admin.markMessage(form({ id: 'm1' }));
    expect(await one('select handled, "handledAt" from "ContactMessage"')).toEqual({ handled: false, handledAt: null });
    expect((await one('select recovered from "AbandonedCart"')).recovered).toBe(true);
    expect((await one('select correct from "AiQuestion"')).correct).toBe(true);
  });

  it('approves a review, handles a return and blocks a customer', async () => {
    await admin.moderateReview(form({ id: 'r1', status: 'APPROVED' }));
    await admin.setReturn(form({ id: 'x1', status: 'APPROVED', note: 'ok' }));
    await admin.toggleCustomer(form({ id: 'u1' }));
    expect(await one('select "reviewCount", rating from "Product"')).toEqual({ reviewCount: 1, rating: 4 });
    expect((await one('select status from "ReturnRequest"')).status).toBe('APPROVED');
    expect((await one('select blocked from "User" where id = \'u1\'')).blocked).toBe(true);
    expect(await db.query('select 1 from "Session"')).toEqual([]);
  });

  it('creates, edits and deletes list entries and saves settings', async () => {
    const coupon = { code: 'save10', description: '', type: 'PERCENT', value: '10', minSubtotal: '', maxDiscount: '', usageLimit: '', perUserLimit: '', active: 'on' };
    await expect(admin.saveResource('coupons', null, '', form(coupon))).rejects.toThrow('redirect:');
    expect(await admin.saveResource('coupons', null, '', form(coupon))).toMatch('already used');
    const { id } = await one<{ id: string }>('select id from "Coupon"');
    await expect(admin.saveResource('coupons', id, '', form({ ...coupon, value: '15' }))).rejects.toThrow('redirect:');
    expect((await one('select value from "Coupon"')).value).toBe(15);
    await expect(admin.saveResource('pages', null, '', form({ slug: 'about', title: 'Us', body: 'x' }))).rejects.toThrow('redirect:');
    await expect(admin.saveResource('banners', null, '', form({ placement: 'HERO', title: 'Hi', href: '/shop', image: '', subtitle: '', ctaLabel: '', sortOrder: '', active: 'on' }))).rejects.toThrow('redirect:');
    await expect(admin.deleteResource(form({ resource: 'coupons', id, confirm: 'on' }))).rejects.toThrow('redirect:');
    expect(await db.query('select 1 from "Coupon"')).toEqual([]);
    const { SETTING_FIELDS, getSettings } = await import('../lib/settings');
    // Each field gets a value of the kind the form sends: a switch, a number, or text.
    const value = (k: string, now = '') => (/Enabled$|^taxInclusive$/.test(k) ? 'true' : /^(aiModel|gaId)$/.test(k) ? '' : /^\d+$/.test(now) ? now : /(Fee|At|MaxOrder|Limit|Hours|Per100|Paise|Points)$/.test(k) ? '1' : now);
    const current = await getSettings() as unknown as Record<string, string>;
    const settings = form(Object.fromEntries(SETTING_FIELDS.map(([k]) => [k, value(k, current[k])])));
    expect(await admin.saveSettings('', settings)).toBe('Saved.');
    expect(await admin.saveSettings('', settings)).toBe('Saved.');
  });

  it('takes back points when an order is returned, once', async () => {
    await db.exec('insert into "Setting" ("key", value) values ($1,$2) on duplicate key update value = $2', ['loyaltyEnabled', 'true']);
    await db.exec('update "Order" set subtotal = 100000');
    const { orderPoints, account } = await import('../lib/loyalty');
    await orderPoints('o1');
    const earned = (await account('u1')).balance;
    expect(earned).toBeGreaterThan(0);
    await db.exec('update "Order" set status = $1', ['RETURNED']);
    await orderPoints('o1');
    await orderPoints('o1');
    expect((await account('u1')).balance).toBe(0);
  });

  it('records who referred a new customer and saves a birthday once', async () => {
    const account = await import('../app/account-actions');
    await expect(account.customerSignUp({}, form({ name: 'New', email: 'new@example.com', password: 'a-long-password', ref: 'abcdef1234' }))).rejects.toThrow('redirect:/account');
    expect((await one('select "referredBy" from "User" where email = \'new@example.com\'')).referredBy).toBe('u2');
    expect(await account.saveBirthday({}, form({ birthday: '1990-05-04' }))).toEqual({ done: 'Saved.' });
    expect((await account.saveBirthday({}, form({ birthday: '1991-05-04' }))).error).toBeTruthy();
  });
});
