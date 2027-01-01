'use server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { addCategory, ORDER_STATUSES, parseProduct, saveProduct } from '@/lib/admin';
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
  const id = text(form, 'id'), status = text(form, 'status');
  if (!ORDER_STATUSES.includes(status)) return;
  const done = await query(`update "Order" set status = $2::text::"OrderStatus",
    "deliveredAt" = case when $2::text = 'DELIVERED' then (now() at time zone 'utc') else "deliveredAt" end
    where id = $1 and status::text <> $2::text returning id`, [id, status]);
  if (done.length) await query(`insert into "OrderEvent" (id, "orderId", status, note) values (gen_random_uuid()::text, $1, $2::text::"OrderStatus", 'Changed in admin')`, [id, status]);
  revalidatePath('/admin/orders');
}
export async function markCart(form: FormData) {
  await requireAdmin();
  await query('update "AbandonedCart" set recovered = true where id = $1', [text(form, 'id')]);
  revalidatePath('/admin/carts');
}
export async function markMessage(form: FormData) {
  await requireAdmin();
  await query('update "ContactMessage" set handled = not handled where id = $1', [text(form, 'id')]);
  revalidatePath('/admin/messages');
}
