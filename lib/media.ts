import { AwsClient } from 'aws4fetch';

export const MAX_UPLOAD = 2 * 1024 * 1024;
export const KEY = /^(products\/[0-9a-f-]{36}\.(webp|jpg|png)|reviews\/[0-9a-f-]{36}\.(webp|jpg|png|mp4))$/;

// Vercel reserves the plain AWS_* key names, so the Neon connection's prefixed names are read first.
const env = (name: string) => process.env[`STOREFRONT_V2_${name}`] || process.env[name] || '';

export function storage() {
  const [endpoint, id, secret] = ['AWS_ENDPOINT_URL_S3', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY'].map(env);
  if (!endpoint || !id || !secret) return null;
  const client = new AwsClient({ accessKeyId: id, secretAccessKey: secret, region: env('AWS_REGION') || 'us-east-1', service: 's3' });
  return {
    host: new URL(endpoint).host,
    fetch: (key: string, init?: RequestInit) => client.fetch(`${endpoint.replace(/\/$/, '')}/${process.env.STORAGE_BUCKET || 'assets'}/${key}`, init),
  };
}

/** MP4 files carry "ftyp" at byte 4. */
export const isMp4 = (b: Uint8Array) => String.fromCharCode(...b.slice(4, 8)) === 'ftyp';

/** The type is read from the file's first bytes, never from its name or what the browser claims. */
export function imageType(b: Uint8Array): { ext: 'webp' | 'jpg' | 'png'; mime: string } | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b[0] === 0x89 && text(1, 4) === 'PNG') return { ext: 'png', mime: 'image/png' };
  return null;
}
