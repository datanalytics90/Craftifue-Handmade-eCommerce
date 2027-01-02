// Guides, gallery, workshops and back-in-stock requests.
import { randomUUID } from 'node:crypto';
import { hasDb, query } from './db';
import { sendMail, siteUrl } from './mail';
import { tx } from './orders';

/** Empty, not an error, until migration 004 has created the table. */
export async function optional<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (!hasDb()) return [];
  try { return await query<T>(sql, params); } catch (e) {
    if ((e as { code?: string }).code === '42P01') return [];
    throw e;
  }
}

export type Guide = { slug: string; title: string; videoUrl: string; steps: string; product: string };
export const guides = () => optional<Guide>(`select g.slug, g.title, g."videoUrl", g.steps, p.name product from "Guide" g join "Product" p on p.slug = g.slug and p.active where g.active order by g.title`);

/** The video ID of a YouTube address, or nothing. Only this ID is ever put into the page. */
export function youtubeId(url: string): string {
  return /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&].*)?$/.exec(url.trim())?.[1] ?? '';
}

export type Photo = { id: string; image: string; caption: string; name: string; slug: string; product: string | null };
export const gallery = () => optional<Photo>(`select g.id, g.image, g.caption, g.name, g.slug, p.name product from "GalleryPhoto" g left join "Product" p on p.slug = g.slug and p.active
  where g.active and g.consent order by g."sortOrder", g.id`);

export type Workshop = { id: string; title: string; description: string; mode: string; place: string; startsAt: Date; price: number; seats: number; left: number };
const TAKEN = `coalesce((select sum(seats) from "WorkshopBooking" b where b."workshopId" = w.id and b.status <> 'CANCELLED'), 0)`;
export const workshops = () => optional<Workshop>(`select w.id, w.title, w.description, w.mode, w.place, w."startsAt", w.price, w.seats, greatest(w.seats - ${TAKEN}, 0)::int "left"
  from "Workshop" w where w.active and w."startsAt" > (now() at time zone 'utc') order by w."startsAt"`);

/** A request for seats; the shop confirms it. Returns a message when it cannot be taken. */
export async function book(workshopId: string, v: { name: string; email: string; phone: string; seats: number }): Promise<string> {
  return tx(async (c) => {
    const { rows: [w] } = await c.query(`select seats from "Workshop" where id = $1 and active and "startsAt" > (now() at time zone 'utc') for update`, [workshopId]);
    if (!w) return 'This workshop is no longer open.';
    const { rows: [t] } = await c.query(`select coalesce(sum(seats), 0)::int taken, count(*) filter (where lower(email) = lower($2))::int mine from "WorkshopBooking" where "workshopId" = $1 and status <> 'CANCELLED'`, [workshopId, v.email]);
    if (t.mine) return 'This email already has a request for this workshop.';
    if (v.seats > w.seats - t.taken) return w.seats > t.taken ? `Only ${w.seats - t.taken} seats are left.` : 'This workshop is full.';
    await c.query('insert into "WorkshopBooking" (id, "workshopId", name, email, phone, seats) values ($1,$2,$3,$4,$5,$6)', [randomUUID(), workshopId, v.name, v.email, v.phone, v.seats]);
    return '';
  });
}

const IN_STOCK = `exists(select 1 from "Variant" v where v."productId" = p.id and v.active and v.stock > 0)`;

/** Emails people whose product is back. An address is marked only once the mail server has taken it. */
export async function notifyRestocked(): Promise<number> {
  const due = await optional<{ id: string; email: string; name: string; slug: string }>(
    `select a.id, a.email, p.name, p.slug from "StockAlert" a join "Product" p on p.slug = a.slug and p.active where a."notifiedAt" is null and ${IN_STOCK} order by a."createdAt" limit 100`);
  let sent = 0;
  for (const a of due) {
    if (!(await sendMail(a.email, `Back in stock: ${a.name}`, `You asked us to tell you. ${a.name} is available again:\n${siteUrl()}/product/${a.slug}\n\nThis is the only email we send for this request.`))) continue;
    await query(`update "StockAlert" set "notifiedAt" = (now() at time zone 'utc') where id = $1`, [a.id]);
    sent++;
  }
  return sent;
}
