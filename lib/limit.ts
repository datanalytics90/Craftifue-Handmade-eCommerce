import { exec, query } from './db';

/** Counts attempts per key in a fixed window; false once the limit is passed. */
export async function allow(key: string, max: number, seconds: number): Promise<boolean> {
  // `count` is set first: both cases must see the old "resetAt".
  await exec(`insert into "RateLimit" ("key", count, "resetAt") values ($1, 1, date_add(utc_timestamp(3), interval $2 second))
    on duplicate key update
      count = case when "resetAt" < utc_timestamp(3) then 1 else count + 1 end,
      "resetAt" = case when "resetAt" < utc_timestamp(3) then date_add(utc_timestamp(3), interval $2 second) else "resetAt" end`, [key, seconds]);
  const [row] = await query<{ count: number }>('select count from "RateLimit" where "key" = $1', [key]);
  return row.count <= max;
}
export const clientIp = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
