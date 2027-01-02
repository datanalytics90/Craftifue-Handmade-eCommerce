'use server';
import { isGaId } from '@/lib/analytics';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { addCategory, ORDER_STATUSES, parseProduct, saveProduct } from '@/lib/admin';
import { changeStatus } from '@/lib/orders';
import { after } from 'next/server';
import { orderPoints } from '@/lib/loyalty';
import { sendCartReminders } from '@/lib/reminders';
import { sendOrderUpdate } from '@/lib/whatsapp';
import { parseResource, resources } from '@/lib/resources';
import { SETTING_FIELDS } from '@/lib/settings';
import { requireAdmin, signIn, signOut } from '@/lib/auth';
import { exec, hasDb, isDuplicate, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';

const text = (f: FormData, k: string) => String(f.get(k) ?? '');
const refresh = () => revalidatePath('/', 'layout');

export async function login(_: string, form: FormData): Promise<string> {
  if (!hasDb()) return 'The database is not connected. Set MYSQL_URL and redeploy.';
  if (!(await allow(`login:${clientIp(await headers())}`, 8, 900))) return 'Too many tries. Wait 15 minutes.';
  if (!(await signIn(text(form, 'email'), text(form, 'password')))) return 'Email or password is not correct.';
  redirect('/admin');
}
export async function logout() {
  await signOut();
  redirect('/admin/login');
}
export async function editProduct(id: string | null, _: string, form: FormData): Promise<string> {
  await requireAdmin();
  const { data, error } = parseProduct(form);
  if (!data) return error!;
  await saveProduct(id, data);
  refresh();
  redirect('/admin/products');
}
export async function createCategory(form: FormData) {
  await requireAdmin();
  await addCategory(text(form, 'name'));
  refresh();
}
export async function toggleCategory(form: FormData) {
  await requireAdmin();
  await exec('update "Category" set active = not active where id = $1', [text(form, 'id')]);
  refresh();
}
export async function setOrderStatus(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (ORDER_STATUSES.includes(status)) {
    const id = text(form, 'id');
    await changeStatus(id, status);
    await orderPoints(id);
    after(() => sendOrderUpdate(id));
  }
  revalidatePath('/admin/orders', 'layout');
}
export async function setTracking(form: FormData) {
  await requireAdmin();
  await exec('update "Order" set courier = $2, "trackingNumber" = $3, "trackingUrl" = $4, notes = $5 where id = $1',
    [text(form, 'id'), text(form, 'courier').trim(), text(form, 'trackingNumber').trim(), text(form, 'trackingUrl').trim(), text(form, 'notes').trim()]);
  revalidatePath('/admin/orders', 'layout');
}
export async function markPaidByHand(form: FormData) {
  await requireAdmin();
  await exec(`update "Order" set "paymentStatus" = 'PAID' where id = $1 and "paymentMethod" = 'COD' and status <> 'CANCELLED'`, [text(form, 'id')]);
  revalidatePath('/admin/orders', 'layout');
}
export async function markCart(form: FormData) {
  await requireAdmin();
  await exec('update "AbandonedCart" set recovered = true where id = $1', [text(form, 'id')]);
  revalidatePath('/admin/carts');
}
export async function markMessage(form: FormData) {
  await requireAdmin();
  await exec(`update "ContactMessage" set "handledAt" = case when handled then null else utc_timestamp(3) end, handled = not handled where id = $1`, [text(form, 'id')]);
  revalidatePath('/admin/messages');
}

export async function saveResource(name: string, id: string | null, _: string, form: FormData): Promise<string> {
  await requireAdmin();
  const r = resources[name];
  if (!r) return 'Unknown list.';
  const { values, error } = parseResource(r, form);
  if (!values) return error!;
  const stamp = r.stamp ? `, "${r.stamp}" = utc_timestamp(3)` : '';
  try {
    if (id) await exec(`update "${r.table}" set ${r.fields.map((f, i) => `"${f.name}" = $${i + 2}`).join(', ')}${stamp} where id = $1`, [id, ...values]);
    else await exec(`insert into "${r.table}" (id, ${r.fields.map((f) => `"${f.name}"`).join(', ')}${r.stamp ? `, "${r.stamp}"` : ''})
      values ($1, ${r.fields.map((_, i) => `$${i + 2}`).join(', ')}${r.stamp ? `, utc_timestamp(3)` : ''})`, [randomUUID(), ...values]);
  } catch (e) {
    if (isDuplicate(e)) return 'That code or address name is already used.';
    throw e;
  }
  refresh();
  redirect(`/admin/manage/${name}`);
}
export async function deleteResource(form: FormData) {
  await requireAdmin();
  const r = resources[text(form, 'resource')];
  if (r && form.has('confirm')) await exec(`delete from "${r.table}" where id = $1`, [text(form, 'id')]);
  refresh();
  redirect(`/admin/manage/${text(form, 'resource')}`);
}
export async function saveSettings(_: string, form: FormData): Promise<string> {
  await requireAdmin();
  const values = SETTING_FIELDS.map(([key]) => [key, text(form, key).trim().slice(0, 500)] as const);
  for (const [key, value] of values) {
    if (['codFee', 'codMaxOrder', 'shippingFee', 'freeShippingAt'].includes(key) && !/^\d{1,6}$/.test(value)) return `${key} must be a whole number of rupees.`;
    if ((/Enabled$/.test(key) || key === 'taxInclusive') && value !== 'true' && value !== 'false') return `${key} must be true or false.`;
    if (['aiDailyLimit', 'cartReminderHours', 'pointsPer100', 'pointValuePaise', 'minRedeemPoints', 'silverAt', 'goldAt', 'platinumAt', 'referralPoints', 'birthdayPoints'].includes(key) && !/^\d{1,7}$/.test(value)) return `${key} must be a whole number.`;
    if (key === 'aiModel' && value && !/^claude-[a-z0-9-]{3,40}$/.test(value)) return 'The AI model name starts with claude-.';
    if (key === 'gaId' && value && value !== 'off' && !isGaId(value)) return 'The Google Analytics ID looks like G-XXXXXXXXXX, in capitals.';
  }
  for (const [key, value] of values) await exec('insert into "Setting" ("key", value) values ($1, $2) on duplicate key update value = $2', [key, value]);
  refresh();
  return 'Saved.';
}
export async function moderateReview(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (status !== 'APPROVED' && status !== 'REJECTED') return;
  await exec('update "Review" set status = $2 where id = $1', [text(form, 'id'), status]);
  await exec(`update "Product" p join (select "productId", count(case when status = 'APPROVED' then 1 end) n,
    coalesce(avg(case when status = 'APPROVED' then rating end), 0) average from "Review" where "productId" = (select "productId" from "Review" where id = $1) group by "productId") s
    on p.id = s."productId" set p."reviewCount" = s.n, p.rating = s.average`, [text(form, 'id')]);
  refresh();
}
export async function setReturn(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (!['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'].includes(status)) return;
  await exec('update "ReturnRequest" set status = $2, "adminNote" = $3 where id = $1', [text(form, 'id'), status, text(form, 'note').trim()]);
  revalidatePath('/admin/returns');
}
export async function toggleCustomer(form: FormData) {
  await requireAdmin();
  await exec(`update "User" set blocked = not blocked where id = $1 and role = 'CUSTOMER'`, [text(form, 'id')]);
  const [user] = await query<{ blocked: boolean }>(`select blocked from "User" where id = $1 and role = 'CUSTOMER'`, [text(form, 'id')]);
  if (user?.blocked) await exec('delete from "Session" where "userId" = $1', [text(form, 'id')]);
  revalidatePath('/admin/customers');
}

export async function remindCart(form: FormData) {
  await requireAdmin();
  await sendCartReminders(text(form, 'id'));
  revalidatePath('/admin/carts');
}
export async function markAnswer(form: FormData) {
  await requireAdmin();
  await exec('update "AiQuestion" set correct = $2 where id = $1', [text(form, 'id'), text(form, 'correct') === 'true']);
  revalidatePath('/admin/assistant');
}
