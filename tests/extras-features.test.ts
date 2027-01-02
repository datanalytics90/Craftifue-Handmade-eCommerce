import { describe, expect, it } from 'vitest';
import { youtubeId } from '../lib/extras';
import { feed } from '../lib/feed';
import { totals } from '../lib/pricing';
import { parseResource, resources } from '../lib/resources';
import type { Settings } from '../lib/settings';

const s = { shippingFee: '50', freeShippingAt: '0', codFee: '0', taxInclusive: 'true', giftWrapEnabled: 'true', giftWrapFee: '49' } as Settings;
const items = [{ price: 10000, quantity: 1, gstRate: 0 }];

describe('gift wrap', () => {
  it('adds the fee only when asked for and switched on', () => {
    expect(totals(items, s, 'RAZORPAY', null, null, null, true)).toMatchObject({ giftFee: 4900, total: 19900 });
    expect(totals(items, s, 'RAZORPAY').total).toBe(15000);
    expect(totals(items, { ...s, giftWrapEnabled: 'false' }, 'RAZORPAY', null, null, null, true).giftFee).toBe(0);
  });
});

describe('guides', () => {
  it('takes only real YouTube links', () => {
    expect(youtubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=5')).toBe('dQw4w9WgXcQ');
    expect(youtubeId('https://evil.test/watch?v=dQw4w9WgXcQ')).toBe('');
    const form = new FormData();
    form.set('slug', 'kit'); form.set('title', 'How'); form.set('videoUrl', 'javascript:alert(1)');
    expect(parseResource(resources.guides!, form).error).toMatch(/YouTube/);
  });
});

describe('merchant feed', () => {
  const p = { name: 'Tray & <set>', slug: 'tray', category: 'Trays', group: 'x', price: 54900, bestseller: false, isNew: false, stock: 0 };
  it('lists only products with the owner’s own photos, safely escaped', () => {
    expect(feed([{ ...p, image: '/photos/tray.webp' }], 'https://x.test')).not.toContain('<item>');
    const out = feed([{ ...p, image: '/media/products/a.webp' }], 'https://x.test');
    expect(out).toContain('Tray &amp; &lt;set&gt;');
    expect(out).toContain('<g:availability>out_of_stock</g:availability>');
    expect(out).toContain('https://x.test/media/products/a.webp');
  });
});
