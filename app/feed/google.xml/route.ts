import { feed } from '@/lib/feed';
import { siteUrl } from '@/lib/mail';
import { getSettings } from '@/lib/settings';
import { getCatalog } from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  if ((await getSettings()).merchantFeedEnabled !== 'true') return new Response('Not found', { status: 404 });
  return new Response(feed(await getCatalog(), siteUrl()), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=0, s-maxage=3600' } });
}
