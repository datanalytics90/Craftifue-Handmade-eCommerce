import { query } from './db';

/** Counts attempts per key in a fixed window; false once the limit is passed. */
export async function allow(key: string, max: number, seconds: number): Promise<boolean> {
  const [row] = await query<{ count: number }>(`
    insert into "RateLimit" (key, count, "resetAt") values ($1, 1, (now() at time zone 'utc') + make_interval(secs => $2))
    on conflict (key) do update set
      count = case when "RateLimit"."resetAt" < (now() at time zone 'utc') then 1 else "RateLimit".count + 1 end,
      "resetAt" = case when "RateLimit"."resetAt" < (now() at time zone 'utc') then excluded."resetAt" else "RateLimit"."resetAt" end
    returning count`, [key, seconds]);
  return row.count <= max;
}
export const clientIp = (h: Headers) => h.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
