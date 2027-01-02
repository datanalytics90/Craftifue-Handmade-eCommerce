// The reports in Admin > Reports. Money is stored in paise and reported in rupees.
import { query } from './db';

export type Column = { key: string; label: string; money?: boolean; pdf?: false };
export type Report = { title: string; dated: boolean; columns: Column[]; sql: string; note?: string };
export type Row = Record<string, string | number | null>;

// createdAt is stored as UTC; a report day is a day in India.
const day = (c: string) => `((${c} at time zone 'utc') at time zone 'Asia/Kolkata')::date`;
const date = (c: string) => `to_char(${day(c)}, 'YYYY-MM-DD')`;
const between = (c: string) => `${day(c)} between $1::date and $2::date`;
const rupees = (c: string) => `(${c} / 100.0)::float8`;
const SOLD = `o.status not in ('CANCELLED','PENDING_PAYMENT','RETURNED')`;

export const REPORTS: Record<string, Report> = {
  orders: { title: 'Orders', dated: true, note: 'Every order placed in the period, whatever its status.', columns: [
    { key: 'date', label: 'Date' }, { key: 'number', label: 'Order' }, { key: 'customer', label: 'Customer' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone', pdf: false },
    { key: 'status', label: 'Status' }, { key: 'payment', label: 'Payment' }, { key: 'method', label: 'Method' }, { key: 'subtotal', label: 'Subtotal', money: true, pdf: false },
    { key: 'discount', label: 'Discount', money: true }, { key: 'shipping', label: 'Shipping', money: true }, { key: 'codFee', label: 'COD fee', money: true, pdf: false },
    { key: 'tax', label: 'Tax', money: true, pdf: false }, { key: 'total', label: 'Total', money: true }, { key: 'coupon', label: 'Coupon', pdf: false },
  ], sql: `select ${date('o."createdAt"')} date, o.number, o.shipping->>'name' customer, o.email, o.phone, o.status::text status, o."paymentStatus"::text payment, o."paymentMethod"::text method,
    ${rupees('o.subtotal')} subtotal, ${rupees('o.discount')} discount, ${rupees('o."shippingFee"')} shipping, ${rupees('o."codFee"')} "codFee", ${rupees('o.tax')} tax, ${rupees('o.total')} total, o."couponCode" coupon
    from "Order" o where ${between('o."createdAt"')} order by o."createdAt" desc` },
  sales: { title: 'Sales by day', dated: true, note: 'Cancelled, returned and unpaid orders are left out.', columns: [
    { key: 'date', label: 'Date' }, { key: 'orders', label: 'Orders' }, { key: 'discount', label: 'Discount', money: true }, { key: 'shipping', label: 'Shipping', money: true }, { key: 'total', label: 'Order value', money: true },
  ], sql: `select ${date('o."createdAt"')} date, count(*)::int orders, ${rupees('sum(o.discount)')} discount, ${rupees('sum(o."shippingFee")')} shipping, ${rupees('sum(o.total)')} total
    from "Order" o where ${SOLD} and ${between('o."createdAt"')} group by 1 order by 1 desc` },
  products: { title: 'Products sold', dated: true, note: 'Cancelled, returned and unpaid orders are left out. Value is before order discounts.', columns: [
    { key: 'product', label: 'Product' }, { key: 'option', label: 'Option' }, { key: 'sku', label: 'SKU' }, { key: 'units', label: 'Units' }, { key: 'value', label: 'Value', money: true },
  ], sql: `select i.name product, i."variantName" "option", i.sku, sum(i.quantity)::int units, ${rupees('sum(i.price * i.quantity)')} value
    from "OrderItem" i join "Order" o on o.id = i."orderId" where ${SOLD} and ${between('o."createdAt"')} group by 1, 2, 3 order by 5 desc, 1` },
  buyers: { title: 'Customer purchases', dated: true, note: 'Who bought what, by email. Cancelled, returned and unpaid orders are left out.', columns: [
    { key: 'customer', label: 'Customer' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone', pdf: false }, { key: 'product', label: 'Product' }, { key: 'option', label: 'Option' },
    { key: 'units', label: 'Units' }, { key: 'value', label: 'Value', money: true }, { key: 'last', label: 'Last bought' },
  ], sql: `select max(o.shipping->>'name') customer, lower(o.email) email, max(o.phone) phone, i.name product, i."variantName" "option", sum(i.quantity)::int units,
    ${rupees('sum(i.price * i.quantity)')} value, max(${date('o."createdAt"')}) "last"
    from "OrderItem" i join "Order" o on o.id = i."orderId" where ${SOLD} and ${between('o."createdAt"')} group by lower(o.email), i.name, i."variantName" order by 2, 7 desc` },
  tax: { title: 'GST by rate', dated: true, note: 'From order lines as recorded at checkout. Order discounts and shipping are not spread across rates, so check with your accountant before filing.', columns: [
    { key: 'rate', label: 'GST %' }, { key: 'units', label: 'Units' }, { key: 'value', label: 'Line value', money: true }, { key: 'tax', label: 'Tax', money: true },
  ], sql: `select i."gstRate" rate, sum(i.quantity)::int units, ${rupees('sum(i.price * i.quantity)')} value, ${rupees('sum(i."taxAmount")')} tax
    from "OrderItem" i join "Order" o on o.id = i."orderId" where ${SOLD} and ${between('o."createdAt"')} group by 1 order by 1` },
  stock: { title: 'Products and stock', dated: false, note: 'One row per product option. Export it, edit price, MRP or stock, and import it again below.', columns: [
    { key: 'sku', label: 'SKU' }, { key: 'product', label: 'Product' }, { key: 'option', label: 'Option' }, { key: 'category', label: 'Category' },
    { key: 'price', label: 'Price', money: true }, { key: 'mrp', label: 'MRP', money: true }, { key: 'stock', label: 'Stock' }, { key: 'active', label: 'On site' },
  ], sql: `select v.sku, p.name product, v.name "option", c.name category, ${rupees('v.price')} price, ${rupees('v.mrp')} mrp, v.stock, case when p.active then 'yes' else 'no' end active
    from "Variant" v join "Product" p on p.id = v."productId" join "Category" c on c.id = p."categoryId" where v.active order by p.name, v."sortOrder"` },
  customers: { title: 'Customers', dated: false, note: 'Registered shoppers. Orders and value leave out cancelled, returned and unpaid orders.', columns: [
    { key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }, { key: 'phone', label: 'Phone' }, { key: 'joined', label: 'Joined' }, { key: 'orders', label: 'Orders' }, { key: 'spent', label: 'Order value', money: true },
  ], sql: `select u.name, u.email, coalesce(u.mobile, u.phone, '') phone, ${date('u."createdAt"')} joined, count(o.id)::int orders, ${rupees('coalesce(sum(o.total), 0)')} spent
    from "User" u left join "Order" o on o."userId" = u.id and ${SOLD} where u.role::text = 'CUSTOMER' group by u.id order by 6 desc, 1` },
  pincodes: { title: 'Delivery pincodes', dated: false, note: 'Export, edit and import again below.', columns: [
    { key: 'prefix', label: 'Prefix' }, { key: 'label', label: 'Area' }, { key: 'serviceable', label: 'Deliver' }, { key: 'cod', label: 'COD' }, { key: 'fee', label: 'Fee', money: true },
  ], sql: `select prefix, label, case when serviceable then 'yes' else 'no' end serviceable, case when "codAvailable" then 'yes' else 'no' end cod, ${rupees('fee')} fee from "PincodeRule" order by prefix` },
};

const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

/** The asked-for period, or the last 30 days in India. */
export function period(from?: unknown, to?: unknown, now = new Date()): [string, string] {
  const today = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const end = isDay(to) ? to : today;
  const start = isDay(from) ? from : new Date(Date.parse(`${end}T00:00:00Z`) - 29 * 86_400_000).toISOString().slice(0, 10);
  return start <= end ? [start, end] : [end, start];
}

export const runReport = (r: Report, from: string, to: string) => query<Row>(r.sql, r.dated ? [from, to] : []);
