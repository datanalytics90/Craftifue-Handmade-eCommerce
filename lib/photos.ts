// AI-generated illustrative images. Replace the product ones with photos of real stock before selling.
import type { Product } from './filter';

const photo = (name: string) => `/photos/${name}.webp`;

export const photos = {
  hero: photo('hero'), heroCard: photo('plate'), tileA: photo('resin'), tileB: photo('magnets'),
  introFeature: photo('gift'), feature: photo('artisan'), sideA: photo('hanging'), sideB: photo('diyas'),
  customA: photo('nameplate'), customB: photo('mandalakit'),
};

const bySlug: Record<string, string> = {
  'painted-diya-set-of-6': 'diyas',
  'pre-marked-mdf-mandala-round-base': 'base',
  'hexagon-mdf-coasters-set-of-6': 'coasters',
  'artist-brush-set-10-pieces': 'brushes',
  'mandala-art-diy-kit': 'mandalakit',
  'kids-paint-your-own-magnet-kit': 'magnets',
  'mdf-square-base-set-of-4': 'squares',
  'mdf-clock-base-with-movement': 'clock',
  'hand-finished-wooden-name-plate': 'nameplate',
  'stretched-cotton-canvas-pack-of-2': 'canvas',
  'crystal-clear-epoxy-resin-kit': 'epoxy',
  'acrylic-colour-set-12-shades': 'acrylic',
  'pinewood-serving-tray-with-handles': 'tray',
  'mandala-dotting-tool-kit': 'dotting',
  'resin-coaster-making-kit': 'resin',
  'mandala-wall-hanging': 'hanging',
};

export const NO_PHOTO = '/brand/no-photo.svg';

/** An admin-set https or /photos/ address wins, then the illustration for that product. */
export function productPhoto(p: Pick<Product, 'slug' | 'image'>, url: string | null | undefined = p.image): string {
  if (url && (url.startsWith('https://') || url.startsWith('/photos/') || url.startsWith('/media/') || url === NO_PHOTO)) return url;
  return bySlug[p.slug] ? photo(bySlug[p.slug]) : NO_PHOTO;
}
