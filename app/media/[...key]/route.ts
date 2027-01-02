import { imageType, isMp4, KEY, storage } from '@/lib/media';

/** Serves product and review media from the private bucket. Only those two folders are reachable. */
export async function GET(request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  const store = storage();
  if (!store || !KEY.test(key)) return new Response('Not found', { status: 404 });
  const res = await store.fetch(key);
  if (!res.ok) return new Response('Not found', { status: 404 });
  const bytes = new Uint8Array(await res.arrayBuffer());
  const mime = key.endsWith('.mp4') ? (isMp4(bytes) ? 'video/mp4' : null) : imageType(bytes)?.mime;
  if (!mime) return new Response('Not found', { status: 404 });
  // Each upload gets a new name, so a copy can be cached for good.
  const headers: Record<string, string> = { 'content-type': mime, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' };
  // Safari only plays video when the server answers byte ranges.
  const range = mime === 'video/mp4' ? /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '') : null;
  if (range) {
    const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : bytes.length - 1, bytes.length - 1);
    if (from > to) return new Response(null, { status: 416 });
    return new Response(bytes.slice(from, to + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${from}-${to}/${bytes.length}`, 'accept-ranges': 'bytes' } });
  }
  return new Response(bytes, { headers });
}
