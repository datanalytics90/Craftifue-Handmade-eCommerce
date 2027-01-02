import { timingSafeEqual } from 'node:crypto';
import { exec, hasDb } from '@/lib/db';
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
  // Keep a year of visit events.
  await exec(`delete from "Event" where "createdAt" < date_sub(utc_timestamp(3), interval 365 day)`);
  return Response.json({ reminders, birthdays });
}
