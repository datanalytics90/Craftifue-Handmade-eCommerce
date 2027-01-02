export type Product = {
  name: string; slug: string; category: string; group: string;
  price: number; mrp?: number; bestseller: boolean; isNew: boolean; image?: string; stock?: number; summary?: string; description?: string;
  variants?: { id: string; name: string; price: number; stock: number }[]; custom?: { label: string; max: number; required?: boolean; colours?: string; designs?: string };
  material?: string; dimensions?: string; care?: string; pairsWith?: string; offer?: { label: string; ends?: string };
};

export const chips = [
  { id: 'all', label: 'All' },
  { id: 'bestsellers', label: 'Bestsellers' },
  { id: 'new', label: 'New' },
  { id: 'kits', label: 'DIY kits' },
] as const;

export type Chip = (typeof chips)[number]['id'];

export function filterProducts(list: Product[], chip: Chip): Product[] {
  if (chip === 'bestsellers') return list.filter((p) => p.bestseller);
  if (chip === 'new') return list.filter((p) => p.isNew);
  if (chip === 'kits') return list.filter((p) => p.group === 'DIY Kits');
  return list;
}
