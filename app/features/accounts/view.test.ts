import { describe, expect, it } from 'vitest';
import { formatMove } from './view';

describe('formatMove', () => {
  it('bertanda tanpa Rp', () => {
    expect(formatMove(300_000)).toBe('+300.000');
    expect(formatMove(-24_000)).toBe('−24.000');
    expect(formatMove(0)).toBe('0');
  });
});
