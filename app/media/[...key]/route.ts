import { imageType, KEY, storage } from '@/lib/media';

/** Serves product photos from the private bucket. Only the product image folder is reachable. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  const store = storage();
  if (!store || !KEY.test(key)) return new Response('Not found', { status: 404 });
  const res = await store.fetch(key);
  if (!res.ok) return new Response('Not found', { status: 404 });
  const bytes = new Uint8Array(await res.arrayBuffer());
  const type = imageType(bytes);
  if (!type) return new Response('Not found', { status: 404 });
  // Each upload gets a new name, so a copy can be cached for good.
  return new Response(bytes, { headers: { 'content-type': type.mime, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, s-maxage=31536000, immutable' } });
}
