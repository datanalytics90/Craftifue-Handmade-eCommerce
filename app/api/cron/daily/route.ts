import { timingSafeEqual } from 'node:crypto';
import { notifyRestocked } from '@/lib/extras';
import { hasDb, query } from '@/lib/db';
import { birthdayPoints } from '@/lib/loyalty';
import { sendCartReminders } from '@/lib/reminders';

/** Run once a day by Vercel Cron, which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  const want = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`);
  const got = Buffer.from(request.headers.get('authorization') ?? '');
  if (!process.env.CRON_SECRET || got.length !== want.length || !timingSafeEqual(got, want)) return new Response('Unauthorized', { status: 401 });
  if (!hasDb()) return Response.json({});
  const reminders = await sendCartReminders();
  const birthdays = await birthdayPoints();
  const restocked = await notifyRestocked();
  // Keep a year of visit events.
  await query(`delete from "Event" where "createdAt" < (now() at time zone 'utc') - interval '365 days'`);
  return Response.json({ reminders, birthdays, restocked });
}
