import { randomUUID } from 'node:crypto';
import { currentCustomer } from '@/lib/auth';
import { allow } from '@/lib/limit';
import { imageType, isMp4, MAX_UPLOAD, storage } from '@/lib/media';

const MAX_VIDEO = 4 * 1024 * 1024; // Vercel accepts request bodies up to 4.5 MB

/** A signed-in shopper adds a photo or short video to their review. It shows only after the review is approved. */
export async function POST(request: Request) {
  const fail = (error: string, status: number) => Response.json({ error }, { status });
  const user = await currentCustomer();
  if (!user) return fail('Sign in to add photos.', 401);
  const store = storage();
  if (!store) return fail('Photo upload is not available yet.', 503);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_VIDEO) return fail('Use a file under 4 MB.', 413);
  if (!(await allow(`review-upload:${user.id}`, 12, 3600))) return fail('Too many uploads. Try again later.', 429);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const image = imageType(bytes);
  const type = image ?? (isMp4(bytes) ? { ext: 'mp4', mime: 'video/mp4' } : null);
  if (!type || bytes.length > (image ? MAX_UPLOAD : MAX_VIDEO)) return fail('Use a photo under 2 MB or an MP4 video under 4 MB.', 400);
  const key = `reviews/${randomUUID()}.${type.ext}`;
  const res = await store.fetch(key, { method: 'PUT', body: bytes, headers: { 'content-type': type.mime } });
  return res.ok ? Response.json({ url: `/media/${key}` }) : fail('Upload failed. Try again.', 502);
}
