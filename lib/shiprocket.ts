// Books couriers through Shiprocket for orders the owner sends from admin, and applies its tracking updates.
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { query } from './db';
import { sendMail, siteUrl } from './mail';
import { orderPoints } from './loyalty';
import { notifyAdmin } from './notify';
import { changeStatus, type Shipping } from './orders';
import { getSettings } from './settings';
import { sendOrderUpdate } from './whatsapp';

const BASE = () => process.env.SHIPROCKET_API_URL || 'https://apiv2.shiprocket.in/v1/external';
export const shiprocketReady = () => !!(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);

export type Parcel = { weight: number; length: number; breadth: number; height: number };
type Order = { id: string; number: string; email: string; status: string; paymentStatus: string; paymentMethod: string; shipping: Shipping; subtotal: number; discount: number;
  shippingFee: number; codFee: number; giftFee?: number; tax: number; taxInclusive: boolean; total: number; accessToken: string; trackingNumber: string; createdAt: Date };
type Item = { name: string; variantName: string; sku: string; quantity: number; price: number; hsn: string };

const rs = (paise: number) => paise / 100;

/** Shiprocket's total is sub_total - total_discount + shipping + transaction charges, which must equal what the shopper pays. */
export function orderPayload(o: Order, items: Item[], pickup: string, parcel: Parcel) {
  const a = o.shipping;
  return {
    order_id: o.number,
    order_date: new Date(o.createdAt.getTime() + 19_800_000).toISOString().slice(0, 16).replace('T', ' '),
    pickup_location: pickup,
    billing_customer_name: a.name, billing_last_name: '',
    billing_address: a.line1, billing_address_2: [a.line2, a.landmark].filter(Boolean).join(', '),
    billing_city: a.city, billing_pincode: a.pincode, billing_state: a.state, billing_country: 'India',
    billing_email: o.email, billing_phone: a.phone.replace(/\D/g, '').slice(-10),
    shipping_is_billing: true,
    // One SKU may appear twice with different personalisation; Shiprocket wants each line's SKU to be different.
    order_items: items.map((i, n) => ({
      name: i.variantName === 'Standard' ? i.name : `${i.name}, ${i.variantName}`,
      sku: items.findIndex((x) => x.sku === i.sku) === n ? i.sku : `${i.sku}-${n + 1}`,
      units: i.quantity, selling_price: rs(i.price), hsn: i.hsn,
    })),
    payment_method: o.paymentMethod === 'COD' && o.paymentStatus !== 'PAID' ? 'COD' : 'Prepaid',
    sub_total: rs(o.subtotal), total_discount: rs(o.discount), shipping_charges: rs(o.shippingFee),
    transaction_charges: rs(o.codFee + (o.taxInclusive ? 0 : o.tax)), giftwrap_charges: rs(o.giftFee ?? 0),
    ...parcel,
  };
}

export function parseParcel(form: FormData): Parcel | null {
  const [weight, length, breadth, height] = ['weight', 'length', 'breadth', 'height'].map((k) => Number(form.get(k)));
  return weight > 0 && weight <= 100 && [length, breadth, height].every((n) => n >= 1 && n <= 300) ? { weight, length, breadth, height } : null;
}

async function call(path: string, token: string, body: unknown): Promise<any> {
  const res = await fetch(`${BASE()}${path}`, {
    method: 'POST', signal: AbortSignal.timeout(20_000),
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = Object.values(data.errors ?? {})[0];
    throw new Error(String((Array.isArray(first) ? first[0] : first) ?? data.message ?? `error ${res.status}`).slice(0, 300));
  }
  return data;
}

/** Creates the Shiprocket order, gets a tracking number and asks for pickup. Safe to press again after a failure. Returns what to tell the owner. */
export async function bookCourier(orderId: string, parcel: Parcel): Promise<string> {
  if (!shiprocketReady()) return 'Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in Vercel first.';
  const s = await getSettings();
  if (s.shiprocketEnabled === 'false') return 'Shiprocket booking is switched off in Settings.';
  const [o] = await query<Order>('select *, status::text status, "paymentStatus"::text "paymentStatus", "paymentMethod"::text "paymentMethod" from "Order" where id = $1', [orderId]);
  if (!o || !['CONFIRMED', 'PROCESSING', 'PACKED'].includes(o.status)) return 'Only confirmed orders that have not been dispatched can be sent.';
  if (o.trackingNumber) return 'This order already has a tracking number.';
  // One booking at a time: a second click within two minutes is refused.
  const claimed = await query(`insert into "Shipment" ("orderId") values ($1) on conflict ("orderId") do update set "createdAt" = (now() at time zone 'utc')
    where "Shipment"."createdAt" < (now() at time zone 'utc') - interval '2 minutes' returning "shipmentId"`, [orderId]) as { shipmentId: string | null }[];
  if (!claimed.length) return 'This order is being sent. Wait two minutes, then reload.';
  let shipmentId = claimed[0]!.shipmentId;
  try {
    const { token } = await call('/auth/login', '', { email: process.env.SHIPROCKET_EMAIL, password: process.env.SHIPROCKET_PASSWORD });
    if (!shipmentId) {
      const items = await query<Item>('select name, "variantName", sku, quantity, price, hsn from "OrderItem" where "orderId" = $1', [orderId]);
      const made = await call('/orders/create/adhoc', token, orderPayload(o, items, s.shiprocketPickup, parcel));
      if (!made.shipment_id) throw new Error(made.message || 'no shipment was created');
      shipmentId = String(made.shipment_id);
      await query('update "Shipment" set "srOrderId" = $2, "shipmentId" = $3 where "orderId" = $1', [orderId, String(made.order_id), shipmentId]);
    }
    const assigned = await call('/courier/assign/awb', token, { shipment_id: Number(shipmentId) });
    const awb = String(assigned.response?.data?.awb_code ?? '').trim();
    if (!awb) throw new Error(assigned.response?.data?.awb_assign_error || assigned.message || 'no tracking number was given. Check your Shiprocket wallet balance');
    const courier = String(assigned.response.data.courier_name ?? 'Shiprocket'), url = `https://shiprocket.co/tracking/${encodeURIComponent(awb)}`;
    await query('update "Order" set courier = $2, "trackingNumber" = $3, "trackingUrl" = $4 where id = $1', [orderId, courier, awb, url]);
    await changeStatus(orderId, 'PACKED');
    await sendOrderUpdate(orderId);
    // The booking stands even if the email cannot be sent.
    const mailed = await sendMail(o.email, `Your Craftifue order ${o.number} is packed`,
      `Your order ${o.number} is packed and booked with ${courier}.\n\nTracking number: ${awb}\nTrack your parcel: ${url}\n\nYour order: ${siteUrl()}/order/${o.accessToken}`);
    const pickup = await call('/courier/generate/pickup', token, { shipment_id: [Number(shipmentId)] }).catch((e: Error) => ({ error: e.message }));
    const result = (pickup.pickup_status === 1 ? `Booked. Tracking number ${awb}. Pickup requested.`
      : `Booked. Tracking number ${awb}. The pickup request was not confirmed, so schedule it in Shiprocket.`)
      + (mailed ? ' Tracking emailed to the customer.' : ' The tracking email was not sent.');
    // The form leaves the page once the order has a tracking number, so the history keeps the result.
    await query('insert into "OrderEvent" (id, "orderId", status, note) values ($1,$2,\'PACKED\',$3)', [randomUUID(), orderId, result]);
    return result;
  } catch (e) {
    // Free the claim so the button works again at once, keeping any shipment already created so it is not made twice.
    if (shipmentId) await query(`update "Shipment" set "createdAt" = '1970-01-01' where "orderId" = $1`, [orderId]);
    else await query('delete from "Shipment" where "orderId" = $1', [orderId]);
    return `Shiprocket: ${(e as Error).message}. Check Shiprocket before trying again.`;
  }
}

export function tokenOk(given: string, expected = process.env.SHIPROCKET_WEBHOOK_TOKEN): boolean {
  if (!expected) return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const ORDER = ['CONFIRMED', 'PROCESSING', 'PACKED', 'SHIPPED', 'DELIVERED'];
/** The store status a courier status means, or null when it should not change the order. */
export function statusFor(courier: string): 'SHIPPED' | 'DELIVERED' | 'PROBLEM' | null {
  const c = courier.trim().toUpperCase().replace(/[_-]+/g, ' ');
  if (c === 'DELIVERED') return 'DELIVERED';
  if (/^(SHIPPED|PICKED UP|IN TRANSIT|OUT FOR DELIVERY|REACHED AT DESTINATION HUB)$/.test(c)) return 'SHIPPED';
  if (/^(RTO|CANCEL|LOST|DAMAGED|UNDELIVERED|DESTROYED)/.test(c)) return 'PROBLEM';
  return null;
}

/** Applies one tracking update. Orders only move forward; returns and failures are sent to the owner to decide. */
export async function applyTracking(awb: string, courierStatus: string): Promise<void> {
  const next = statusFor(courierStatus);
  if (!awb || !next) return;
  const [o] = await query<{ id: string; number: string; status: string }>(`select id, number, status::text status from "Order" where "trackingNumber" = $1`, [awb]);
  if (!o || !ORDER.includes(o.status)) return;
  if (next === 'PROBLEM') {
    const first = await query('insert into "WebhookEvent" (id, event) values ($1, $2) on conflict do nothing returning id', [`sr:${awb}:${courierStatus}`.slice(0, 190), 'shiprocket']);
    if (first.length) await notifyAdmin(`Courier problem on order ${o.number}`, [['Order', o.number], ['Courier says', courierStatus.slice(0, 80)]]);
    return;
  }
  if (ORDER.indexOf(next) <= ORDER.indexOf(o.status)) return;
  await changeStatus(o.id, next);
  await query(`update "OrderEvent" set note = 'Courier update' where "orderId" = $1 and status = $2::text::"OrderStatus" and note = 'Changed in admin'`, [o.id, next]);
  await orderPoints(o.id);
  await sendOrderUpdate(o.id);
}
