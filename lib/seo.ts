import type { Metadata } from 'next';

export const page = (title: string, description: string, path: string): Metadata => ({
  title: `${title} | Craftifue`, description, alternates: { canonical: path },
});

/** "<" is escaped so catalogue text can never close the script tag. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');

/** Cut at a word, short enough for a search result. */
export const clip = (text: string, max = 155) => text.length <= max ? text : `${text.slice(0, max).replace(/\s+\S*$/, '')}…`;
