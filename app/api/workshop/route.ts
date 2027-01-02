import { after } from 'next/server';
import { hasDb } from '@/lib/db';
import { book } from '@/lib/extras';
import { allow, clientIp } from '@/lib/limit';
import { notifyAdmin } from '@/lib/notify';

export async function POST(req: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  if (!hasDb()) return fail('Booking is not available right now.', 503);
  const body = await req.json().catch(() => null);
  const text = (x: unknown) => String(x ?? '').trim().slice(0, 200);
  const v = { name: text(body?.name), email: text(body?.email).toLowerCase(), phone: text(body?.phone).slice(0, 15), seats: Number(body?.seats) };
  if (!v.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || !/^(\+91)?[6-9]\d{9}$/.test(v.phone.replace(/[\s-]/g, '')) || !Number.isInteger(v.seats) || v.seats < 1 || v.seats > 10) return fail('Check your name, email, 10-digit mobile number and seats.', 400);
  if (!(await allow(`workshop:${clientIp(req.headers)}`, 5, 600))) return fail('Too many requests. Try again in a few minutes.', 429);
  const error = await book(text(body?.workshop), v);
  if (error) return fail(error, 409);
  after(() => notifyAdmin(`Workshop booking request from ${v.name}`, [['Name', v.name], ['Email', v.email], ['Phone', v.phone], ['Seats', String(v.seats)]], v.email));
  return Response.json({ ok: true });
}
