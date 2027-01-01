import { existsSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { demoProducts } from '../lib/catalog';
import { photos, productPhoto } from '../lib/photos';

describe('images', () => {
  it('exist for every slot and every product', () => {
    const paths = [...Object.values(photos), ...demoProducts.map((p) => productPhoto(p))];
    expect(paths.filter((p) => !existsSync('public' + p))).toEqual([]);
  });
});
