import { randomUUID } from 'node:crypto';
import { currentAdmin } from '@/lib/auth';
import { imageType, MAX_UPLOAD, storage } from '@/lib/media';

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  if (!(await currentAdmin())) return fail('Sign in again.', 401);
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== req.headers.get('host')) return fail('Not allowed.', 403);
  const store = storage();
  if (!store) return fail('Image storage is not connected.', 503);
  if (Number(req.headers.get('content-length')) > MAX_UPLOAD) return fail('The image is too large.', 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_UPLOAD) return fail('The image is too large.', 413);
  const type = imageType(bytes);
  if (!type) return fail('Use a JPG, PNG or WebP image.', 415);
  const key = `products/${randomUUID()}.${type.ext}`;
  const res = await store.fetch(key, { method: 'PUT', body: bytes, headers: { 'content-type': type.mime } });
  if (!res.ok) {
    console.error('Upload failed', res.status, store.host);
    return fail('Storage refused the upload.', 502);
  }
  return Response.json({ url: `/media/${key}` });
}
