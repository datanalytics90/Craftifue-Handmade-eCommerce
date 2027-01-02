'use server';
import { notifyRestocked } from '@/lib/extras';
import { spendSlabs } from '@/lib/loyalty';
import { isGaId } from '@/lib/analytics';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { addCategory, ORDER_STATUSES, parseProduct, saveProduct } from '@/lib/admin';
import { changeStatus } from '@/lib/orders';
import { bookCourier, parseParcel } from '@/lib/shiprocket';
import { after } from 'next/server';
import { orderPoints } from '@/lib/loyalty';
import { sendCartReminders } from '@/lib/reminders';
import { sendOrderUpdate } from '@/lib/whatsapp';
import { parseResource, resources } from '@/lib/resources';
import { readRecords, runImport, type Preview } from '@/lib/import';
import { isSwitch, SETTING_FIELDS } from '@/lib/settings';
import { requireAdmin, signIn, signOut } from '@/lib/auth';
import { hasDb, query } from '@/lib/db';
import { allow, clientIp } from '@/lib/limit';

const text = (f: FormData, k: string) => String(f.get(k) ?? '');
const refresh = () => revalidatePath('/', 'layout');

export async function login(_: string, form: FormData): Promise<string> {
  if (!hasDb()) return 'The database is not connected. Set DATABASE_URL and redeploy.';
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
  await query('update "Category" set active = not active where id = $1', [text(form, 'id')]);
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
export async function sendToCourier(_: string, form: FormData): Promise<string> {
  await requireAdmin();
  const parcel = parseParcel(form);
  if (!parcel) return 'Enter a weight up to 100 kg and sizes from 1 to 300 cm.';
  const message = await bookCourier(text(form, 'id'), parcel);
  revalidatePath('/admin/orders', 'layout');
  return message;
}
export async function setTracking(form: FormData) {
  await requireAdmin();
  await query('update "Order" set courier = $2, "trackingNumber" = $3, "trackingUrl" = $4, notes = $5 where id = $1',
    [text(form, 'id'), text(form, 'courier').trim(), text(form, 'trackingNumber').trim(), text(form, 'trackingUrl').trim(), text(form, 'notes').trim()]);
  revalidatePath('/admin/orders', 'layout');
}
export async function markPaidByHand(form: FormData) {
  await requireAdmin();
  await query(`update "Order" set "paymentStatus" = 'PAID' where id = $1 and "paymentMethod" = 'COD' and status <> 'CANCELLED'`, [text(form, 'id')]);
  revalidatePath('/admin/orders', 'layout');
}
export async function markCart(form: FormData) {
  await requireAdmin();
  await query('update "AbandonedCart" set recovered = true where id = $1', [text(form, 'id')]);
  revalidatePath('/admin/carts');
}
export async function markMessage(form: FormData) {
  await requireAdmin();
  await query(`update "ContactMessage" set handled = not handled, "handledAt" = case when handled then null else (now() at time zone 'utc') end where id = $1`, [text(form, 'id')]);
  revalidatePath('/admin/messages');
}

export async function saveResource(name: string, id: string | null, _: string, form: FormData): Promise<string> {
  await requireAdmin();
  const r = resources[name];
  if (!r) return 'Unknown list.';
  if (r.table === 'Coupon') form.set('code', (text(form, 'code').trim() || `CF-${randomUUID().slice(0, 6)}`).toUpperCase());
  const { values, error } = parseResource(r, form);
  if (!values) return error!;
  // Enum columns need the text cast to their type.
  const cast = (field: string, n: number) => r.table === 'Coupon' && field === 'type' ? `$${n}::text::"CouponType"` : field === 'placement' ? `$${n}::text::"BannerPlacement"` : `$${n}`;
  const stamp = r.stamp ? `, "${r.stamp}" = (now() at time zone 'utc')` : '';
  try {
    if (id) await query(`update "${r.table}" set ${r.fields.map((f, i) => `"${f.name}" = ${cast(f.name, i + 2)}`).join(', ')}${stamp} where id = $1`, [id, ...values]);
    else await query(`insert into "${r.table}" (id, ${r.fields.map((f) => `"${f.name}"`).join(', ')}${r.stamp ? `, "${r.stamp}"` : ''})
      values ($1, ${r.fields.map((f, i) => cast(f.name, i + 2)).join(', ')}${r.stamp ? `, (now() at time zone 'utc')` : ''})`, [randomUUID(), ...values]);
  } catch (e) {
    if ((e as { code?: string }).code === '23505') return 'That code or address name is already used.';
    if ((e as { code?: string }).code === '42703') return 'The database needs the latest update before this can be saved.';
    if ((e as { code?: string }).code === '42P01') return 'The database needs update 004 before this can be saved.';
    throw e;
  }
  refresh();
  redirect(`/admin/manage/${name}`);
}
export async function deleteResource(form: FormData) {
  await requireAdmin();
  const r = resources[text(form, 'resource')];
  if (r && form.has('confirm')) await query(`delete from "${r.table}" where id = $1`, [text(form, 'id')]);
  refresh();
  redirect(`/admin/manage/${text(form, 'resource')}`);
}
export async function saveSettings(_: string, form: FormData): Promise<string> {
  await requireAdmin();
  if (text(form, 'emailOtpEnabled') === 'true'
    && !(await query(`select 1 from information_schema.tables where table_name = 'LoginCode'`)).length)
    return 'Run database update 005 before switching on code sign-in.';
  const values = SETTING_FIELDS.map(([key]) => [key, text(form, key).trim().slice(0, 500)] as const);
  // These write to tables or columns from update 004; switching them on earlier would break checkout.
  if (['giftWrapEnabled', 'stockAlertsEnabled'].some((k) => text(form, k) === 'true')
    && !(await query(`select 1 from information_schema.columns where table_name = 'Order' and column_name = 'giftFee'`)).length)
    return 'Run database update 004 before switching on gift wrap or "Notify me".';
  for (const [key, value] of values) {
    if (['codFee', 'codMaxOrder', 'shippingFee', 'freeShippingAt', 'giftWrapFee'].includes(key) && !/^\d{1,6}$/.test(value)) return `${key} must be a whole number of rupees.`;
    if (isSwitch(key) && value !== 'true' && value !== 'false') return `${key} must be true or false.`;
    if (['aiDailyLimit', 'cartReminderHours', 'pointsPer100', 'pointValuePaise', 'minRedeemPoints', 'silverAt', 'saleEarlyHours', 'goldAt', 'platinumAt', 'referralPoints', 'birthdayPoints'].includes(key) && !/^\d{1,7}$/.test(value)) return `${key} must be a whole number.`;
    if (key === 'spendDiscounts' && value && spendSlabs(value).length !== value.split(',').length) return 'Write spend discounts like 2000:5, 4000:10.';
    if (key === 'spendDiscountBasis' && value !== 'order' && value !== 'past') return 'Spend discounts count order or past.';
    if (key === 'saleEarlyTier' && !['Iron', 'Gold', 'Platinum'].includes(value)) return 'Choose Iron, Gold or Platinum for early access.';
    if (key === 'twilioVerifySid' && value && !/^VA[0-9a-f]{32}$/i.test(value)) return 'The Verify service SID starts with VA and is 34 characters.';
    if (key === 'aiModel' && value && !/^claude-[a-z0-9-]{3,40}$/.test(value)) return 'The AI model name starts with claude-.';
    if (key === 'gaId' && value && value !== 'off' && !isGaId(value)) return 'The Google Analytics ID looks like G-XXXXXXXXXX, in capitals.';
  }
  for (const [key, value] of values) await query('insert into "Setting" (key, value) values ($1, $2) on conflict (key) do update set value = $2', [key, value]);
  refresh();
  return 'Saved.';
}
export async function moderateReview(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (status !== 'APPROVED' && status !== 'REJECTED') return;
  await query('update "Review" set status = $2::text::"ReviewStatus" where id = $1', [text(form, 'id'), status]);
  await query(`update "Product" p set "reviewCount" = s.n, rating = s.avg from (select "productId", count(*) filter (where status = 'APPROVED')::int n,
    coalesce(avg(rating) filter (where status = 'APPROVED'), 0) avg from "Review" where "productId" = (select "productId" from "Review" where id = $1) group by 1) s where p.id = s."productId"`, [text(form, 'id')]);
  refresh();
}
export async function setReturn(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (!['REQUESTED', 'APPROVED', 'REJECTED', 'COMPLETED'].includes(status)) return;
  await query('update "ReturnRequest" set status = $2::text::"ReturnStatus", "adminNote" = $3 where id = $1', [text(form, 'id'), status, text(form, 'note').trim()]);
  revalidatePath('/admin/returns');
}
export async function toggleCustomer(form: FormData) {
  await requireAdmin();
  const [user] = await query<{ blocked: boolean }>(`update "User" set blocked = not blocked where id = $1 and role = 'CUSTOMER' returning blocked`, [text(form, 'id')]);
  if (user?.blocked) await query('delete from "Session" where "userId" = $1', [text(form, 'id')]);
  revalidatePath('/admin/customers');
}

export async function remindCart(form: FormData) {
  await requireAdmin();
  await sendCartReminders(text(form, 'id'));
  revalidatePath('/admin/carts');
}
export async function markAnswer(form: FormData) {
  await requireAdmin();
  await query('update "AiQuestion" set correct = $2 where id = $1', [text(form, 'id'), text(form, 'correct') === 'true']);
  revalidatePath('/admin/assistant');
}

export async function importFile(form: FormData): Promise<Preview> {
  await requireAdmin();
  const no = (summary: string): Preview => ({ summary, changes: [], errors: [], applied: false });
  const kind = text(form, 'kind'), file = form.get('file');
  if ((kind !== 'stock' && kind !== 'pincodes') || !(file instanceof File)) return no('Choose what to import and a file.');
  if (file.size > 700_000) return no('That file is over 700 KB. Split it into smaller files.');
  try {
    const records = await readRecords(file.name, Buffer.from(await file.arrayBuffer()));
    const preview = await runImport(kind, records, text(form, 'apply') === 'true');
    if (preview.applied) refresh();
    return preview;
  } catch (e) {
    console.error('Import failed', (e as Error).message);
    return no(e instanceof SyntaxError ? 'The JSON file is not valid.' : (e as Error).message.startsWith('Use a ') || (e as Error).message.startsWith('The JSON') ? (e as Error).message : 'The file could not be read or saved. Check it and try again.');
  }
}

export async function setBooking(form: FormData) {
  await requireAdmin();
  const status = text(form, 'status');
  if (['NEW', 'CONFIRMED', 'CANCELLED'].includes(status)) await query('update "WorkshopBooking" set status = $2 where id = $1', [text(form, 'id'), status]);
  refresh();
}

export async function sendStockAlerts() {
  await requireAdmin();
  await notifyRestocked();
  refresh();
}
