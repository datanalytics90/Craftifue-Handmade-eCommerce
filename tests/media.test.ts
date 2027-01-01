import { describe, it, expect } from 'vitest';
import { imageOk } from '../lib/admin';
import { imageType, KEY } from '../lib/media';

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));

describe('uploads', () => {
  it('recognises images by content and rejects the rest', () => {
    expect(imageType(bytes('RIFF0000WEBPVP8 '))?.ext).toBe('webp');
    expect(imageType(bytes('\xff\xd8\xff\xe0'))?.ext).toBe('jpg');
    expect(imageType(bytes('<svg onload=alert(1)>'))).toBeNull();
  });
  it('only serves generated product keys', () => {
    expect(KEY.test('products/123e4567-e89b-12d3-a456-426614174000.webp')).toBe(true);
    expect(KEY.test('products/../secret.webp')).toBe(false);
    expect(KEY.test('invoices/123e4567-e89b-12d3-a456-426614174000.webp')).toBe(false);
  });
  it('accepts uploaded addresses on a product', () => {
    expect(imageOk('/media/products/a.webp')).toBe(true);
  });
});
