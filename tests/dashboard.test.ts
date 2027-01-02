import { describe, it, expect } from 'vitest';
import { change, fillDays } from '../lib/dashboard';

describe('dashboard figures', () => {
  it('compares with the period before, and says nothing when that had no sales', () => {
    expect([change(150, 100), change(50, 100), change(10, 0)]).toEqual([50, -50, null]);
  });
  it('lists every day up to today, with zero for quiet days', () => {
    const out = fillDays([{ day: '2026-12-31', orders: 2, value: 900 }], 3, '2027-01-01');
    expect(out.map((d) => [d.day, d.value])).toEqual([['2026-12-30', 0], ['2026-12-31', 900], ['2027-01-01', 0]]);
  });
});
