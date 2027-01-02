// Google Merchant Center product feed.
import type { Product } from './filter';

const xml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Google wants pictures of the actual item, so only photos the owner added are listed, never the built-in illustrations. */
export const realPhoto = (image?: string) => !!image && (image.startsWith('https://') || image.startsWith('/media/'));

export function feed(products: Product[], base: string): string {
  const items = products.filter((p) => realPhoto(p.image)).map((p) => `<item>
<g:id>${xml(p.slug.slice(0, 50))}</g:id><g:title>${xml(p.name)}</g:title><g:description>${xml((p.description || p.summary || p.name).slice(0, 4900))}</g:description>
<g:link>${base}/product/${p.slug}</g:link><g:image_link>${xml(new URL(p.image!, base).href)}</g:image_link>
<g:price>${(p.price / 100).toFixed(2)} INR</g:price><g:availability>${p.stock === 0 ? 'out_of_stock' : 'in_stock'}</g:availability>
<g:brand>Craftifue</g:brand><g:condition>new</g:condition><g:identifier_exists>no</g:identifier_exists><g:product_type>${xml(p.category)}</g:product_type>
</item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>Craftifue</title><link>${base}</link><description>Craftifue products</description>\n${items.join('\n')}\n</channel></rss>`;
}
