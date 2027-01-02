import QRCode from 'qrcode';
import { requireAdmin } from '@/lib/auth';
import { siteUrl } from '@/lib/mail';

/** A print-ready code that opens the guide page. */
export async function GET(request: Request) {
  await requireAdmin();
  const slug = new URL(request.url).searchParams.get('slug') ?? '';
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return new Response('Not found', { status: 404 });
  const svg = await QRCode.toString(`${siteUrl()}/guides/${slug}`, { type: 'svg', margin: 2, width: 600 });
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml', 'content-disposition': `attachment; filename="qr-${slug}.svg"` } });
}
