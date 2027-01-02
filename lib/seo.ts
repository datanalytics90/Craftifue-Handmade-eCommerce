import type { Metadata } from 'next';

export const page = (title: string, description: string, path: string): Metadata => ({
  title: `${title} | Craftifue`, description: describe(description), alternates: { canonical: path },
});

/** "<" is escaped so catalogue text can never close the script tag. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');

/** Cut at a word, short enough for a search result. */
export const clip = (text: string, max = 155) => text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`;

/** A one-line summary is too thin for a search result, so it gets the shop's line after it. */
export function describe(text: string): string {
  const t = text.trim();
  return t.length >= 90 ? t : clip(`${t}${/[.!?…]$/.test(t) ? '' : '.'} Shop handmade pieces and DIY craft supplies at Craftifue.`);
}

/** These collections show the same products as a top-level page, which is the one search engines should keep. */
export const TWINS = ['diy-kits', 'bases-and-blanks'];
export const collectionPath = (slug: string) => TWINS.includes(slug) ? `/${slug}` : `/collections/${slug}`;

export const breadcrumbs = (base: string, crumbs: [string, string?][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: ([['Home', '/'], ...crumbs] as [string, string?][]).map(([name, href], i) => ({
    '@type': 'ListItem', position: i + 1, name, ...(href ? { item: new URL(href, base).href } : {}),
  })),
});

export const faqData = (faq: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

/** Search Console gives a whole meta tag; the code inside it is what is needed. */
export const verificationCode = (value: string) => (/content=["']([^"']+)["']/.exec(value)?.[1] ?? value).trim();
