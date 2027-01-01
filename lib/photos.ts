// Placeholder artwork (scripts/make-art.py). Swap these paths for real photography.
import type { Product } from './filter';

const art = (name: string) => `/art/${name}.svg`;

export const photos = {
  hero: art('hero'), heroCard: art('hero-card'), tileA: art('tile-a'), tileB: art('tile-b'),
  introFeature: art('intro'), feature: art('feature'), sideA: art('side-a'), sideB: art('side-b'),
  customA: art('custom-a'), customB: art('custom-b'),
};

export function productPhoto(p: Product): string {
  return art(`product-${p.group.toLowerCase().replace(/[^a-z]+/g, '-')}`);
}
