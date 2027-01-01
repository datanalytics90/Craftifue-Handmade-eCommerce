import { demoProducts } from './catalog';
import type { Product } from './filter';

// Demo groupings of the catalogue. Managed in admin from phase 4.
export const collections = [
  { slug: 'festive', title: 'Festive pieces', image: '/photos/diyas.webp', text: 'Painted diyas and pieces for the festive shelf.', match: (p: Product) => p.group === 'Festive' },
  { slug: 'wall-decor', title: 'Wall décor', image: '/photos/hanging.webp', text: 'Hangings and plates that bring pattern to a wall.', match: (p: Product) => p.group === 'Home Decor' || p.slug === 'hand-finished-wooden-name-plate' },
  { slug: 'diy-kits', title: 'DIY kits', image: '/photos/mandalakit.webp', text: 'Bases, colours and tools together, ready to start.', match: (p: Product) => p.group === 'DIY Kits' },
  { slug: 'bases-and-blanks', title: 'Bases and blanks', image: '/photos/coasters.webp', text: 'Plain surfaces waiting for your colours.', match: (p: Product) => p.group === 'DIY Bases' || p.group === 'Canvas' },
];
export const collectionProducts = (slug: string) =>
  demoProducts.filter(collections.find((c) => c.slug === slug)?.match ?? (() => false));
