import { hasDb, query } from './db';

export type Banner = { id: string; placement: 'HERO' | 'PROMO' | 'GALLERY'; title: string; subtitle: string; ctaLabel: string; href: string; image: string };

/** Only banners with a picture that can actually load. */
export async function liveBanners(): Promise<Banner[]> {
  if (!hasDb()) return [];
  return query<Banner>(`select id, placement::text, title, subtitle, "ctaLabel", href, image from "Banner"
    where active and (image like 'https://%' or image like '/media/%' or image like '/photos/%')
      and ("startsAt" is null or "startsAt" <= (now() at time zone 'utc')) and ("endsAt" is null or "endsAt" > (now() at time zone 'utc'))
    order by "sortOrder"`);
}
